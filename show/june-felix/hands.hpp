#pragma once
#include "performance.hpp"

namespace jf {
#ifdef JF_STAGE
// A costume can have full-length sleeves: how far down the forearm they reach, 0 for the everyday clothes.
inline thread_local float costumeSleeve=0;
#endif
inline float rolledCuff(Role who){
#ifdef JF_STAGE
    if(costumeSleeve>0)return costumeSleeve;
#endif
    return who==OKAFOR?.855f:who==ADA?.824f:who==FELIX?.329f:.546f;
}
// Once the wrist and elbow have landed, the last few millimetres are
// compression of the wool and the heel of the hand. Follow the rounded
// plan and upper lip of Apartment::table, tapering off outside the rim.
inline float mapleLift(V p){
    if(p.y>=633||p.y<=614||fabsf(p.x)>555||fabsf(p.z)>395)return 0;
    float x=fabsf(p.x)-489,z=fabsf(p.z)-329;
    float edge=fminf(0,fmaxf(x,z))+hypotf(fmaxf(0,x),fmaxf(0,z))-61;
    if(edge>=5)return 0;
    float top=630-.0375f*sq(fmaxf(0,edge+8));
    float gap=p.y-top;
    return .5f*(sqrtf(gap*gap+.36f)-gap)*ss(614,623,p.y)*ss(5,0,edge)*ss(3,0,gap);
}
// Press the finished mesh, including the braid around the cuff and
// both sides of the weld at the knuckles. Transform the normals with
// the local slope so the highlight flattens with the contact.
inline void restOnMaple(Mesh& g,size_t first){
    for(size_t j=first;j<g.v.size();j++){
        auto& v=g.v[j];
        V p=v.p.xyz;
        float lift=mapleLift(p);
        if(lift<=0)continue;
        auto slope=[&](V axis){
            return (mapleLift(p+axis*.125f)-mapleLift(p-axis*.125f))*4;
        };
        V change={slope(X),slope(Y),slope(Z)},n=v.n.xyz;
        v.n.xyz=unit(n*(1+change.y)-change*n.y,n);
        v.p.y+=lift;
    }
}
// A common contact surface for three layers — facing, sleeve and
// forearm. Measured in the turning chest frame, from the actual knit.
struct SleeveFit {
    static constexpr int N=32;
    Frame chest;
    float height=0,reach=0;
    bool denim=false;
    float form[N+1][N+1];
    P map(V v) const {
        return {atan2f(fabsf(v.x),v.z)*(N/pi),21+v.y/(16*height)};
    }
    void begin(Frame frame,float k,V upper){
        reach=ss(.104f,.402f,dot(upper,frame.y));
        chest=frame;
        height=k;
        for(auto& r:form)std::fill_n(r,N+1,0.f);
    }
    void add(V pt,float allowance){
        P q=map(pt);
        float r=hypotf(pt.x,pt.z)+allowance;
        for(int v=std::max(0,int(q.y)-2);v<=std::min(N,int(q.y)+3);v++)
            for(int u=std::max(0,int(q.x)-2);u<=std::min(N,int(q.x)+3);u++){
                float d=4.9f*sq(v-q.y)+3.7f*sq(u-q.x);
                form[v][u]=fmaxf(form[v][u],r-d);
            }
    }
    V yield(V p,float q,float trim) const {
        if(!height||q<-.89f)return p;
        V v=chest.local(p);
        float radial=hypotf(v.x,v.z);
        if(radial<21.f||radial>298.f)return p;
        P cell=map(v);
        if(cell.y<=0||cell.y>=N)return p;
        int r=int(cell.y),j=std::min(N-1,int(cell.x));
        float x=cell.x-j;
        float limit=mix(mix(form[r][j],form[r][j+1],x),
                        mix(form[r+1][j],form[r+1][j+1],x),cell.y-r);
        float seam=ss(-.84f,-.364f,q);
        float u=limit+14.43f-radial-trim;
        float force=.5f*(u+sqrtf(u*u+51.f))*ss(-21,2,u);
        float d=fminf(81,force*.837f)*seam*ss(0,3,cell.y)*mix(ss(31,26,cell.y),ss(28,22,cell.y),reach);
        // Denim keeps some thickness against the placket. Resolve
        // only the remaining compression after the common drape,
        // feathering back to the shoulder seam and the rolled cuff.
        if(denim&&q<.17f){
            float pad=ss(-.89f,-.471f,q)*ss(.17f,-.07f,q);
            float rim=ss(31.4f,28.4f,cell.y)*ss(0,3,cell.y);
            float inset=limit+3.25f-radial-d;
            float move=.5f*(inset+sqrtf(inset*inset+15))*ss(-12,2,inset);
            d+=.947f*move*pad*rim;
        }
        return p+chest.dir(V{v.x,0,v.z})*(d/radial);
    }
};
// The hand is modelled around the actual solved phalanges. Its forward
// axis runs through the middle metacarpals and the positive normal comes
// out of the back of the hand. Local lengths are in millimetres.
struct Hand {
    Mesh& g;
    const Q (&digits)[5][4];
    Frame wrist,palm;
    V elbow,center,fore,skin;
    V bisector{};
    bool atTable=false;
    float indexSupport=0;
    float bendLoad=0;
    float length,reach,thumb,k,width,sleeve;
    static Frame plane(const Pose& p,int i){
        const auto& digits=p.finger[i];
        const auto& wrist=p.bone[i?WRIST_R:WRIST_L];
        V center=(digits[1][0].xyz+digits[2][0].xyz)*.5f;
        V forward=unit(center-wrist.o);
        V along=unit(digits[0][0].xyz-digits[3][0].xyz);
        V normal=unit(cross(forward,along),wrist.y);
        float alignment=dot(normal,wrist.y);
        normal=mix(wrist.y,normal*(alignment<0?-1.f:1.f),.73f*ss(.09f,.53f,fabsf(alignment)));
        return Frame::look(wrist.o,forward,normal);
    }
    Hand(Mesh& m,const Pose& p,const Head& head,float body,int i)
        :g(m),digits(p.finger[i]),wrist(p.bone[i?WRIST_R:WRIST_L]),elbow(p.bone[i?ELBOW_R:ELBOW_L].o),
        center((digits[1][0].xyz+digits[2][0].xyz)*.5f),
        fore(unit(wrist.o-elbow)),skin(head.complexion),length(len(wrist.o-elbow)),
        reach(len(center-wrist.o)){
        palm=plane(p,i);
        if(i==0)indexSupport=p.indexSupport;
        thumb=dot(palm.x,digits[0][0].xyz-center)<0?-1:1;
        k=head.who==FELIX?1.085f:head.kid?.695f:head.elder?1.15f:1;
        width=body*(head.elder?1.147f:head.man?.938f:.951f);
        sleeve=rolledCuff(head.who);
        if(!head.kid&&!head.elder){
            atTable=p.seat.x!=0;
            auto b=p.bone;
            auto chest=b[CHEST];
            float h=len(b[NECK].o-chest.o)/156.2f;
            V shoulder=b[i?UPPER_R:UPPER_L].o-(i?-1:1)*chest.x*((head.man?18.61f:20.11f)*body)
                -chest.y*((head.man?25.54f:29.81f)*h);
            V upper=unit(elbow-shoulder);
            bisector=unit(upper+fore,fore);
            bendLoad=ss(.921f,.715f,dot(bisector,fore));
        }
    }
    V creaseTint(float crease,float warm,float pad)const{
        return skin*(1+warm*V{.033f,-.043f,-.039f}+pad*V{.083f,.063f,.05f})
                   *(1.f-crease*V{.119f,.187f,.183f});
    }
    // Four phalange rings, with a shared row in each web. The 72
    // outer vertices match the last section of the palm exactly.
    V joint[81]{};
    uint32_t palmBase=0,digitBase[5]{};
    int adjoin(int j,int a)const{
        int x=thumb>0?3-j:j;
        if(a>=20||a<=4)return (72+8*x-12+(a>=20?a-24:a))%72;
        if(a>=8&&a<=16)return 36-8*x+a;
        if(a<8)return x==3?12+a:72+3*x+a-5;
        return x==0?36+a:72+3*(x-1)+19-a;
    }
    void knuckles(){
        // Relax the web and the edge of each palm on the *joined* mesh.
        // An arc that crosses a patch boundary has the same normal on
        // both sides. The guide curves at the finger joints stay pinned.
        constexpr int arm=10,digit=20,offset=81+arm*72,count=offset+4*24*digit;
        struct Neighbours {int n=0,to[6];};
        std::array<Neighbours,count> around{};
        std::array<V,count> p{},sum{};
        std::array<float,count> strength{};
        auto node=[&](int j,int a,int t){
            if(j==4)return t?81+(t-1)*72+a%72:a%72;
            return t?offset+24*(digit*j+t-1)+a%24:adjoin(j,a%24);
        };
        auto each=[&](auto op){
            for(int j=0;j<5;j++){
                int columns=j==4?72:24;
                for(int t=0;t<=(j==4?arm:digit);t++)for(int a=0;a<=columns;a++){
                    int k=node(j,a,t);
                    auto& v=g.v[j==4?palmBase+a-73*t:digitBase[j]+a+25*t];
                    op(j,a,t,columns,k,v);
                }
            }
        };
        auto link=[&](int a,int b){
            auto& list=around[a];
            for(int i=0;i<list.n;i++)if(list.to[i]==b)return;
            if(list.n>=6)throw std::logic_error("Hand topology");
            list.to[list.n++]=b;
        };
        each([&](int j,int a,int t,int n,int i,Vertex& v){
            p[i]=v.p.xyz;
            strength[i]=.59f*ss(j==4?arm:digit,0,t);
            if(a==n)return;
            int right=node(j,a+1,t);
            link(i,right);link(right,i);
            if(t){
                int previous=node(j,a,t-1);
                link(i,previous);link(previous,i);
            }
        });
        for(int pass=0;pass<14;pass++){
            for(int i=0;i<count;i++){
                auto& near=around[i];
                V avg{};
                for(int m=0;m<near.n;m++)avg+=p[near.to[m]];
                sum[i]=mix(p[i],avg/float(near.n),strength[i]);
            }
            p=sum;
        }
        // Relax pinched folds where the shared saddle opens into
        // separate columns on the two sides of a finger.
        for(int pass=0;pass<4;pass++){
            for(int j=0;j<4;j++)for(int t=1;t<=12;t++)for(int a=0;a<24;a++){
                int k=node(j,a,t);
                V pre=p[node(j,a,t-1)],nxt=p[node(j,a,t+1)];
                float turn=dot(unit(p[k]-pre),unit(nxt-p[k]));
                sum[k]=mix(p[k],(pre+nxt)*.5f,.61f*ss(.567f,.127f,turn));
            }
            for(int j=0;j<4;j++)for(int t=1;t<=12;t++)for(int a=0;a<24;a++){
                int k=node(j,a,t);
                p[k]=sum[k];
            }
        }
        sum.fill(V{});
        each([&](int j,int a,int t,int n,int i,Vertex&){
            if(a==n||t==(j==4?arm:digit))return;
            int x=node(j,a+1,t),y=node(j,a,t+1),z=node(j,a+1,t+1);
            V normal=unit(cross(p[z]-p[i],p[y]-p[x]))*(j==4?1.f:-1.f);
            sum[i]+=normal;sum[x]+=normal;sum[y]+=normal;sum[z]+=normal;
        });
        each([&](int j,int,int t,int,int i,Vertex& v){
            v.p.xyz=p[i];
            float weight=ss(j==4?arm:digit,j==4?5:14,t);
            v.n.xyz=unit(mix(v.n.xyz,unit(sum[i],v.n.xyz),weight));
        });
        padContact();
    }
    void padContact(){
        if(!digitBase[4])return;
        // Give opposed pads a common contact surface. The centre lines
        // follow the actual cross sections including a finger that
        // bends around the side of its neighbour.
        constexpr int cap=highDetail?140:60;
        // Ten straight segments per digit, sampled at the same
        // distance along the phalanges in either mesh.
        constexpr int n=10;
        struct Axis{
            Q point[n+1];
            V low{1e5,1e5,1e5},high{-1e5,-1e5,-1e5};
            bool touches(V p)const{
                return simd_all(low<p)&&simd_all(high>p);
            }
            Q nearest(V p)const{
                float best=1e9f;
                Q q{};
                for(int r=0;r<n;r++){
                    V d=point[r+1].xyz-point[r].xyz;
                    V v=p-point[r].xyz;
                    float t=sat(dot(d,v)/fmaxf(.01f,dot(d,d)));
                    V b=v-d*t;
                    float s=dot(b,b);
                    if(s<best){best=s;q=mix(point[r],point[r+1],t);}
                }
                return q;
            }
        } axis[5];
        auto pick=[&](int i,int u,int t)->Vertex&{return g.v[digitBase[i]+u+25*t];};
        for(int i=0;i<5;i++){
            auto& a=axis[i];
            for(int r=0;r<=n;r++){
                int t=r*4;
                if(highDetail&&r>5)t=20+(r-5)*12;
                V center{};
                for(int u=0;u<24;u+=3)center+=pick(i,u,t).p.xyz*.125f;
                float radius=0;
                for(int u=0;u<24;u+=3)radius+=len(pick(i,u,t).p.xyz-center)*.125f;
                a.point[r]=four(center,radius);
                a.low=simd_min(a.low,center-vec(radius+2*k));
                a.high=simd_max(a.high,center+vec(radius+2*k));
            }
        }
        for(int i=0;i<5;i++)for(int j=i+1;j<5;j++){
            if(j!=4&&j>i+1)continue;
            const auto& a=axis[i];const auto& b=axis[j];
            if(simd_any(a.low>b.high)||simd_any(b.low>a.high))continue;
            auto press=[&](int id,const Axis& own,const Axis& other){
                int lo=cap,hi=0;
                float change[cap+1][24]{};
                // The difference between the two signed distances
                // vanishes midway through the contact. Move only the
                // side facing the opposing pad, fading the pressure
                // towards the edge. Leave the shared first row fixed.
                for(int t=1;t<=cap;t++)for(int u=0;u<24;u++){
                    auto& vertex=pick(id,u,t);
                    V p=vertex.p.xyz;
                    if(!other.touches(p))continue;
                    Q b=other.nearest(p);
                    V sb=p-b.xyz;
                    float db=len(sb);
                    if(db>b.w+2*k)continue;
                    Q a=own.nearest(p);
                    V sa=p-a.xyz;
                    float da=len(sa);
                    V v=unit(sa)-unit(sb);
                    float m=len(v);
                    if(m<.7f)continue;
                    float d=(da-a.w-(db-b.w))/m;
                    if(d<-.59f*k)continue;
                    float e=ss(.7f,1.4f,m)*ss(2*k,.7f*k,db-b.w)*ss(0,2.f,t);
                    change[t][u]=e*(d>.43f*k?d+.08f*k:sq(d+.59f*k)/(2.04f*k));
                    vertex.p.xyz-=v*(change[t][u]/m);
                    if(u==0)pick(id,24,t).p.xyz=vertex.p.xyz;
                    lo=std::min(lo,t);hi=std::max(hi,t);
                }
                for(int t=std::max(1,lo-1);t<=std::min(cap-1,hi+1);t++)for(int u=0;u<=24;u++){
                    // Keep the original shading wherever the stencil
                    // has not moved. No normal pop on first contact.
                    float motion=change[t][u%24]+change[t][(u+1)%24]+change[t][(u+23)%24]
                              +change[t-1][u%24]+change[t+1][u%24];
                    if(motion<=0)continue;
                    auto& v=pick(id,u,t);
                    V du=pick(id,(u+1)%24,t).p.xyz-pick(id,(u+23)%24,t).p.xyz;
                    V dv=pick(id,u,t+1).p.xyz-pick(id,u,t-1).p.xyz;
                    V n=unit(cross(dv,du),v.n.xyz);
                    v.n.xyz=unit(mix(v.n.xyz,n,ss(0,6,t)*ss(0,.125f*k,motion)));
                }
            };
            press(i,a,b);press(j,b,a);
        }
    }
    void sweep(const SleeveFit* fit=nullptr){
        float from=-length*(1.173f-sleeve),to=reach-7.3f*k;
        float radius=std::min(32*k,.55f*reach);
        float arc=acosf(std::clamp(dot(palm.z,fore),-1.f,1.f));
        V axis=unit(cross(palm.z,fore),palm.x);
        std::array<V,4> line;
        for(int j=0;j<4;j++)line[j]=digits[j][0].xyz;
        // Transport a continuous section through the wrist. At its far
        // end it follows the step in height and depth at each knuckle.
        palmBase=g.patch(72,82,[&](float u,float t){
            float d=mix(from,to,t+.457f*t*(1-t)),a=tau*u;
            float s=sinf(a),c=cosf(a),f=s*thumb;
            float q=1+d/length;
            float curl=ramp(-radius,radius,d);
            float blend=ss(-radius,radius,d);
            V point;
            if(d< -radius)point=wrist.o+fore*d;
            else if(d>radius)point=wrist.o+palm.z*d;
            else point=wrist.o+radius*(palm.z*sq(curl)-fore*sq(1-curl));
            V side=rot(palm.x,axis,arc*(1-blend));
            V up=rot(palm.y,axis,arc*(1-blend));
            float h=d/k;
            // The thumb side carries the brachioradialis, the opposite
            // side the subcutaneous edge of the ulna. Let the two ridges
            // approach each other as the forearm narrows into the wrist.
            float radial=bell((f-.78f)/.32f,(c-.177f)/.76f);
            float medial=bell((f+.91f)/.33f,(c-.285f)/.53f);
            float muscle=bell((q-.441f)/.312f)*(2.72f*radial-1.31f*medial)
                        +.891f*bell((f+.81f)/.24f,(q-.71f)/.32f);
            float foreRadius=(39.4f-15.3f*ss(.26f,.937f,q)+1.43f*bell((q-.34f)/.19f)+muscle)*width;
            float ulnar=1.87f*bell((h+9)/8,(f+1)/.43f);
            float thenar=5.36f*bell((h-28)/22,(f-.63f)/.39f);
            float hypothenar=3.25f*bell((h-32)/25,(f+.63f)/.39f);
            float palmW=k*(23.55f+11.73f*ss(0,43,h));
            float palmH=k*(21.35f-6.47f*ss(0,35,h));
            float rx=mix(foreRadius,palmW,blend)+k*ulnar;
            float ry=mix(foreRadius*(.922f-.085f*ss(.34f,.86f,q)),palmH,blend);
            float tendonLine=.35f+.194f*ss(.47f,.952f,q);
            ry+=ss(.59f,.876f,q)*(1-blend)*ss(.34f,.96f,c)
                 *k*(.86f*bell((f-tendonLine)/.113f)+.511f*bell((f+.28f)/.132f));
            float back=ss(-.1f,.46f,c)*ss(-34,16,h);
            float tendon=.78f*cosf(f*12.13f+.19f)*back*ss(-26,42,h);
            // Four extensor tendons converge toward the wrist. Let the
            // grooves between them disappear before the sleeve.
            float crest=0,vessel=0;
            if constexpr(highDetail){
                float fan=ss(-22,62,h);
                for(float n:{-1.5f,-.5f,.5f,1.5f}){
                    float track=(.214f+.257f*fan)*n-.055f+.052f*fan;
                    crest+=bell((f-track)/(.119f+.047f*fan));
                }
                float fork=(f+.103f+.31f*ss(-6,28,h))-.068f*sinf(.183f*h);
                vessel=bell(fork/.09f,(h-17)/24)+.57f*bell((fork+.076f+.012f*h)/.102f,(h-14)/16);
                vessel*=back*ss(58,29,h);
                tendon=.23f*tendon+(1.64f*crest-.81f)*ss(-11,33,h)*back+.273f*vessel;
            }
            float pad=ss(.23f,-.68f,c)*ss(-4,18,h);
            float pleat=bell((h-2.22f*s)/1.16f)+.63f*bell((h-4.91f-2.37f*s)/1.68f);
            float path=45.f+13.f*f+7*sq(f);
            float crease=pad*(.74f*bell((h-path)/1.33f)+.85f*bell((h-54.f+7.73f*f)/1.39f)
                         +.84f*bell((f-.11f-.00074f*sq(h-13))/.066f,(h-26)/21.f));
            crease+=ss(0,-1,c)*.51f*pleat;
            float flesh=1.38f*sq(s)*blend+(thenar+hypothenar)*(.25f+.75f*pad);
            V p=point+side*(rx*s)+up*((ry+k*tendon)*c-k*flesh+k*crease*.68f);
            if(q<sleeve+.07f){
                float ease=fit&&fit->height&&sleeve>.5f?.138f:0;
                float compression=fmaxf(ease,(sleeve>.5f?.117f:.051f)*bendLoad);
                p=mix(p,point,compression*ss(sleeve+.07f,sleeve-.047f,q));
            }
#ifdef JF_STAGE
            // Out of sight in a costume's sleeve the arm draws in, so a sleeve that has slid is never too tight for it.
            if(costumeSleeve>0)p=mix(p,point,.42f*ss(sleeve-.045f,sleeve-.13f,q));
#endif
            if(bendLoad&&q<.83f){
                // Soft tissue yields against the inside of the sleeve
                // at a folded elbow. Leave the wrist and grip untouched.
                float x=dot(point-elbow,bisector);
                float pressure=ss(.83f,sleeve-.03f,q)*bendLoad;
                float limit=.522f*x;
                float offset=dot(point-p,bisector);
                if(offset>0&&limit>0){
                    float z=offset/limit;
                    float f=1/sqrtf(sqrtf(1+z*z*z*z));
                    p+=bisector*(offset*(1-f)*pressure);
                }
            }
            if(fit&&q<sleeve+.28f){
                float w=ss(sleeve+.28f,sleeve+.045f,q);
                p=mix(p,fit->yield(p,q,-2.24f),w);
            }
            float join=ss(-63,-9,(d-reach)/k);
            int ix=lroundf(72*u);
            float band=ix<18?ix:ix<54?36-ix:ix-72;
            float lateral=band*.125f;
            float jj=sat(.5f-lateral*thumb/3);
            float outside=std::max(0.f,fabsf(lateral)-1.5f);
            float edge=ss(15.5f,18,fabsf(band));
            float ridges=.5f+.5f*cosf(3*jj*tau);
            float padWidth=(9.27f+2.8f*ridges-.28f*f)*k;
            float end=(1-edge)*(.95f+.05f*fabsf(c));
            float extra=outside*17.35f*k*(1-.312f*edge);
            V dst=spline(line,jj)+palm.x*copysignf(extra,s)
                  +palm.z*(d-reach-k*1.19f*ridges)
                  +palm.y*(padWidth*(c<0?-1:1)*end);
            p=mix(p,dst,join);
            if constexpr(highDetail){
                // Pick up the four heads of the metacarpals where the
                // leading curve meets the base of the fingers.
                float depth=(d-reach)/k;
                float crest=bell((depth+8.04f)/8.6f);
                p+=palm.y*(k*crest*ss(.18f,.73f,c)*(1.131f*ridges-.338f));
            }
            if(t==1)joint[ix%72]=p;
            float warm=ss(.29f,1,join)*(.49f+.24f*ridges);
            float hem=ss(sleeve+.21f,sleeve-.043f,q);
            V col=creaseTint(crease,warm,pad)*(1-.27f*hem);
            if constexpr(highDetail){
                float line=back*ss(4,37,h)*(1-join);
                col*=1+V{.034f,.042f,.032f}*(crest-.57f)*line+V{-.062f,.014f,.023f}*vessel;
            }
            return Vertex(p,Paint(col,SKIN,.584f),highDetail?Q{u*172,d,-.125f,c}:Q{u*172,d,0,0});
        },true,-1)+82*73;
        // The crotch between two fingers follows their shared bend.
        // Stop short of the nearer joint even when the fingers stagger
        // as they slide off an edge.
        for(int slot=0;slot<3;slot++){
            V dorsal=joint[(64+slot*8)%72],ventral=joint[44-8*slot];
            int f=thumb>0?2-slot:slot;
            V reach{};
            for(int d:{f,f+1})reach+=unit(digits[d][1].xyz-digits[d][0].xyz);
            V bisect=unit(reach,palm.z);
            float bend=ss(.945f,.34f,dot(palm.z,bisect));
            V web=unit(mix(palm.z,bisect,.36f+.28f*bend));
            V foot=mix(dorsal,ventral,.5f);
            float shorter=std::min(dot(digits[f][1].xyz-foot,web),dot(digits[f+1][1].xyz-foot,web));
            web*=std::clamp(shorter*(.64f-.12f*bend)/k,5.f,15.31f);
            for(int i=1;i<4;i++){
                float angle=pi*.25f*i;
                joint[72+slot*3+i-1]=mix(dorsal,ventral,.5f-.5f*cosf(angle))
                     +web*(k*sinf(angle));
            }
        }
    }
    // Six rings connect the edge of the palm opening to the thumb.
    static constexpr int u0=24,v0=58,bridge=5,thumbStart=bridge+2;
    uint32_t webBase=0;
    float thenarAngle()const{
        V b=palm.local(digits[4][1].xyz)/k;
        return .25f+.63f*atan2f(-b.y,b.x*thumb);
    }
    uint32_t palmIndex(int dx,int dy)const{
        int u=thumb>0?u0+dx:72-u0-dx;
        return palmBase-73*(82-v0-dy)+u;
    }
    int rimX(int u)const{return std::clamp(6-std::abs(u-12),-3,3);}
    int rimY(int u)const{
        return int(thumb)*std::clamp(std::min(std::abs(u-6)-6,24-u),-3,3);
    }
    uint32_t rim(int u)const{return palmIndex(rimX(u),rimY(u));}
    uint32_t join(int i)const{return palmIndex(i%5-2,i/5-2);}
    void web(){
        // A six by six opening in the radial side of the palm. Its
        // perimeter matches all 24 columns of a finger. Use the 25
        // vertices in its interior for the next ring, seam included.
        size_t end=g.tri.size();
        int x=(thumb>0?u0:72-u0)-3;
        for(int j=2;j>=-3;j--){
            size_t slot=end-6*(72*(82-v0-j)-x);
            g.tri.erase(g.tri.begin()+slot,g.tri.begin()+slot+36);
        }
        g.stitchedFrom(end-6*72*82);
        // Resample the skin surrounding the opening so that a small
        // square on the grid becomes a broad, elliptical palm pad.
        float phase=18+thenarAngle()*72/tau;
        float offset=2.97f*tanhf((phase-u0)*.21f);
        constexpr int R=14;
        struct Sample{Q p,n,c,uv;};
        std::array<std::array<Sample,2*R+1>,2*R+1> rows{};
        for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){
            auto& q=g.v[palmIndex(x,y)];
            rows[y+R][x+R]={q.p,q.n,q.c,q.uv};
        }
        for(int y=-R+1;y<R;y++)for(int x=-R+1;x<R;x++){
            int r=std::max(std::abs(x),std::abs(y));
            if(r<3)continue;
            float rad=hypotf(x,y);
            if(rad>=R)continue;
            float t=(rad-3.f)/(R-3);
            float u=mix(offset+8.4f*x/rad,x*float(R)/rad,t);
            float v=mix(9.74f*y/rad,y*float(R)/rad,t);
            int i=int(floorf(u)),j=int(floorf(v));
            auto a0=rows[j+R][i+R],a1=rows[j+R][i+R+1];
            auto b0=rows[j+R+1][i+R],b1=rows[j+R+1][i+R+1];
            auto read=[&](Q x1,Q x2,Q y1,Q y2){
                return mix(mix(x1,x2,u-i),mix(y1,y2,u-i),v-j);
            };
            auto& out=g.v[palmIndex(x,y)];
            out.p=read(a0.p,a1.p,b0.p,b1.p);
            out.c=read(a0.c,a1.c,b0.c,b1.c);
            out.n=read(a0.n,a1.n,b0.n,b1.n);
            out.n.xyz=unit(out.n.xyz);
            out.uv=read(a0.uv,a1.uv,b0.uv,b1.uv);
        }
        // Reserve the transition in the same order in every pose.
        // Fit it once the thumb and its distal tangent are available.
        size_t start=g.tri.size();
        webBase=g.patch(24,bridge-1,[&](float u,float){
            return g.v[rim(lroundf(u*24))];
        },true,-1);
        for(int i=0;i<=24;i++)g.v[join(i)]=g.v[rim(i)];
        for(int i=0;i<24;i++){
            g.quad(rim(i),join(i),join(i+1),rim(i+1));
            g.quad(join(i),webBase+i,webBase+i+1,join(i+1));
        }
        g.stitchedFrom(start);
    }
    void thenarPad(uint32_t first,size_t indices){
        if(!webBase)return;
        auto endStrip=webBase+25*(bridge-1);
        for(int i=0;i<24;i++)g.quad(endStrip+i,first+i,first+i+1,endStrip+i+1);
        g.stitchedFrom(indices);
        // Pin the outer edge at the palm and the inner one halfway
        // along the proximal phalanx. Match the tangent at each end.
        constexpr int last=thumbStart+(highDetail?35:25);
        auto q=[&](int i,int j)->Vertex&{
            if(j==0)return g.v[rim(i)];
            if(j==1)return g.v[join(i)];
            if(j<thumbStart)return g.v[webBase+(j-2)*25+i];
            return g.v[first+(j-thumbStart)*25+i];
        };
        auto pos=[&](int i,int j){return q((i+24)%24,j).p.xyz;};
        float alpha=thenarAngle();
        V n=palm.x*(thumb*cosf(alpha))-palm.y*sinf(alpha);
        V center{};
        for(int i=0;i<24;i++)center+=pos(i,0)/24;
        for(int u=0;u<=24;u++){
            V origin=pos(u,0),normal=q(u,0).n.xyz;
            V inner=center-origin;
            V tangent=unit(inner-normal*dot(inner,normal));
            float z=-thumb*sinf(tau*u/24);
            V tip=pos(u,last);
            V dest=unit(pos(u,last+1)-pos(u,last-1));
            float span=len(tip-origin);
            float width=std::clamp(.821f*span,7*k,34*k);
            V out=tangent*k*(21.2f+8.22f*std::max(-z,0.f));
            for(int j=1;j<last;j++){
                // The high-detail mesh triples density after row 20.
                float ring=j<=thumbStart+20||!highDetail?float(j):thumbStart+20+(j-thumbStart-20)/3.f;
                float t=ring/(thumbStart+25);
                V p=mix(origin,tip,smooth(t))+(out*(1-t)-dest*width*t)*(1-t)*t;
                p+=n*k*(4.90f-.46f*z+.31f*z*z)*sq(sinf(pi*t));
                q(u,j).p.xyz=p;
                q(u,j).c=mix(q(u,0).c,q(u,last).c,t);
                q(u,j).n.w=mix(q(u,0).n.w,q(u,last).n.w,t);
                // A separate grain for this pad stops the fingertip
                // crease pattern from continuing onto the palm.
                q(u,j).uv=q(u,last).uv;
                q(u,j).uv.y*=t;
                if constexpr(highDetail)q(u,j).uv.z=mix(-.125f,-.25f,ss(.63f,1,t));
            }
        }
        // Relax the palm and thumb together, sharing the entire rim.
        // Keep the surrounding forearm and all contact pads pinned.
        constexpr int R=13,W=2*R+1;
        V panel[W][W]{};
        V surface[W][W]{};
        V thumbPos[24][last+1]{},avg[24][last]{};
        auto panelAt=[&](int x,int y)->V&{return panel[x+R][y+R];};
        auto surfaceAt=[&](int x,int y)->V&{return surface[x+R][y+R];};
        auto inside=[](int x,int y){return std::max(std::abs(x),std::abs(y));};
        for(int x=-R;x<=R;x++)for(int y=-R;y<=R;y++)
            if(inside(x,y)>=3)panelAt(x,y)=g.v[palmIndex(x,y)].p.xyz;
        for(int u=0;u<24;u++)for(int j=1;j<=last;j++)thumbPos[u][j]=pos(u,j);
        auto patch=[&](int u,int j)->V&{
            u=(u+24)%24;
            return j?thumbPos[u][j]:panelAt(rimX(u),rimY(u));
        };
        for(int pass=0;pass<10;pass++){
            for(int x=1-R;x<R;x++)for(int y=1-R;y<R;y++){
                int r=inside(x,y);
                if(r<=3)continue;
                V avg=(panelAt(x+1,y)+panelAt(x-1,y)+panelAt(x,y+1)+panelAt(x,y-1))*.25f;
                surfaceAt(x,y)=mix(panelAt(x,y),avg,.63f*ss(R,6,r));
            }
            for(int u=0;u<24;u++){
                int x=rimX(u),y=rimY(u);
                V sum=patch(u+1,0)+patch(u-1,0)+patch(u,1);
                float mass=3;
                if(std::abs(x)==3){sum+=panelAt(x*4/3,y);mass++;}
                if(std::abs(y)==3){sum+=panelAt(x,y*4/3);mass++;}
                surfaceAt(x,y)=mix(panelAt(x,y),sum/mass,.63f);
                for(int j=1;j<last;j++){
                    V center=(patch(u+1,j)+patch(u-1,j)+patch(u,j-1)+patch(u,j+1))*.25f;
                    avg[u][j]=mix(patch(u,j),center,.59f*ss(last,last-6,j));
                }
            }
            for(int x=1-R;x<R;x++)for(int y=1-R;y<R;y++)if(inside(x,y)>=3)
                panelAt(x,y)=surfaceAt(x,y);
            for(int u=0;u<24;u++)for(int j=1;j<last;j++)thumbPos[u][j]=avg[u][j];
        }
        for(int x=1-R;x<R;x++)for(int y=1-R;y<R;y++){
            int r=inside(x,y);
            if(r<3)continue;
            auto& v=g.v[palmIndex(x,y)];
            v.p.xyz=panelAt(x,y);
            if(r==3)continue;
            V du=panelAt(x+1,y)-panelAt(x-1,y),dv=panelAt(x,y+1)-panelAt(x,y-1);
            V normal=unit(cross(dv,du)*thumb,v.n.xyz);
            v.n.xyz=unit(mix(v.n.xyz,normal,ss(R,8,r)));
        }
        for(int j=0;j<=last;j++)for(int u=0;u<=24;u++){
            int i=u%24;
            V du=patch(i+1,j)-patch(i-1,j);
            V post=j<last?patch(i,j+1):pos(i,j+1);
            int x=rimX(i),y=rimY(i);
            V prev=j?patch(i,j-1):panelAt(std::abs(x)==3?x*4/3:x,std::abs(y)==3?y*4/3:y);
            V normal=unit(cross(post-prev,du),q(u,j).n.xyz);
            q(u,j).p.xyz=patch(i,j);
            q(u,j).n.xyz=normal;
        }
    }

    void finger(int j){
        const auto& bone=digits[j];
        V d=unit(bone[3].xyz-bone[2].xyz);
        float r=bone[3].w;
        // A rounded pad with a flatter dorsal face at the distal joint.
        // Carry the nail frame up the same curve as the skin.
        std::array<Q,7> pts;
        // A root guide carries the frame into the thumb. The surface
        // here is replaced by the branch from the palm in thenarPad.
        pts[0]=j==4?four(mix(wrist.o,bone[0].xyz,.237f),bone[0].w*.72f):
                     four(mix(wrist.o,bone[0].xyz,.67f),bone[0].w*1.28f);
        for(int l=0;l<4;l++){
            Q pt=bone[l];
            pt.w*=l==0?1.09f:l==3?1.049f:1.033f;
            pts[l+1]=pt;
        }
        pts[5]=four(bone[3].xyz+d*(r*.695f),r*.822f);
        pts[6]=four(bone[3].xyz+d*(r*1.086f),.053f);
        // Keep the exact 20 rows where the fingers join the palm. Beyond
        // that weld, sample the creases and the slope of the nail more finely.
        constexpr int rings=highDetail?140:60;
        auto extent=[](int i){return i<=20?float(i)*.1f:2+(i-20)/30.f;};
        auto index=[](float v){return 20.f+(v-2)*30.f;};
        Frame section[rings+1];
        float sizes[rings+1];
        V up=j==4?unit(palm.x*thumb+palm.y*.41f):palm.y;
        for(int i=0;i<=rings;i++){
            float t=highDetail?extent(i)/6:float(i)/rings;
            Q at=spline(pts,t);
            V forward=unit((spline(pts,t+.005f)-spline(pts,t-.005f)).xyz,d);
            Frame f=Frame::look(at.xyz,forward,up);
            section[i]=f;
            sizes[i]=at.w;
            // Both resolutions end in the same cap. Match the slope
            // where the straight segment meets the round pad.
            if(i>=(highDetail?80:40)){
                float q=(t*6-4)*.5f;
                float angle=.5f*pi*q*(.77f+.23f*q);
                section[i].o=bone[3].xyz+d*(r*1.112f*sinf(angle));
                float slope=std::clamp(.822f-bone[2].w*1.033f/r,-.61f,-.04f);
                sizes[i]=r*(1.049f*std::max(0.f,cosf(angle))+.47f*slope*q*sq(1-q));
            }
            up=f.y;
        }
        // A bent finger has corners: the end of the bone pushes the knuckle out, and the skin beyond it draws flat.
        auto bend=[&](int l){return j==4&&l==1?0.f:ss(.97f,.30f,dot(unit(bone[l].xyz-bone[l-1].xyz),unit(bone[l+1].xyz-bone[l].xyz)));};
        const float knuckle=bend(1),second=bend(2);
        size_t indices=g.tri.size();
        auto base=g.patch(24,rings,[&](float u,float t){
            int i=lroundf(t*rings);
            Frame f=section[i];
            float a=tau*u,s=sinf(a),c=cosf(a);
            float dorsal=ss(-.26f,.56f,c),palmar=ss(.16f,-.69f,c);
            float v=highDetail?extent(i):6*t;
            float pip=bell((v-2.03f)/.279f),dip=bell((v-3.04f)/.243f);
            float swelling=.083f*pip+.058f*dip+.034f*bell((v-1)/.28f);
            float crease=0;
            for(float h:{2.f,3.f}){
                float line=v-h+.064f*sq(s);
                crease+=bell(line/.066f)*(.41f+.67f*palmar)
                       +.51f*bell((line+.116f)/.058f)*dorsal;
            }
            // Folded skin across the two joints. An oblique pair on the
            // palmar side and finer secondary creases on the dorsal side.
            float sub=0;
            if constexpr(highDetail)for(float h:{2.f,3.f}){
                float y=v-h+.085f*sq(s)+.024f*s*thumb;
                sub+=dorsal*(.41f*bell((y-.093f)/.031f)+.24f*bell((y+.18f)/.029f));
                sub+=palmar*.54f*bell((y+.126f-.058f*s)/.044f);
            }
            crease+=sub*.76f;
            float end=ss(3.21f,4.21f,v)*ss(5.98f,4.93f,v);
            float width=sizes[i]*(1+swelling+.021f*end-.026f*crease);
            float height=sizes[i]*(.939f+swelling-.064f*crease+.125f*palmar*end-.031f*end*dorsal);
            float y=c*height;
            y-=.058f*width*(pip+dip)*palmar;
            if constexpr(highDetail){
                // The broad sides of the first joint taper toward the
                // tendon, with one low ridge above each interphalangeal
                // joint. Preserve the palmar pad used for contacts.
                float back=ss(.08f,.93f,c);
                float roll=.47f*sinf(1.97f*j+1.4f*thumb)+.62f*s;
                float span=bell((v-1.58f)/.35f)+.86f*bell((v-2.54f)/.3f);
                float ridge=bell((s+.117f*roll)/.45f);
                y+=back*k*((.62f*pip+.413f*dip)*(1-.43f*ridge)
                    +span*(.389f*ridge-.224f)-.127f*crease);
                width*=1+(.024f*pip+.019f*dip-.032f*span)*ss(-.33f,.56f,c);
            }
            {
                float back=ss(-.05f,.85f,c),crest=1-.45f*sq(s);
                y+=back*sizes[i]*crest*(knuckle*(.150f*bell((v-2.02f)/.21f)-.045f*bell((v-1.52f)/.24f)-.050f*bell((v-2.52f)/.22f))
                                       +second*(.105f*bell((v-3.02f)/.19f)-.035f*bell((v-3.42f)/.17f)));
                width*=1+.045f*knuckle*bell((v-2.02f)/.22f)+.030f*second*bell((v-3.02f)/.2f)-.030f*knuckle*bell((v-2.52f)/.24f);
            }
            // The inside of the thumb narrows towards the first flexion
            // crease. Leave a channel down the radial edge of the palm.
            if(j==4)width*=1-.053f*ss(.32f,.91f,-s*thumb)*bell((v-2.47f)/.365f);
            V p=f.o+f.x*(s*width)+f.y*y;
            if(j!=4&&i<17){
                // Span from the metacarpals to the first phalanx.
                // Cubic end tangents preserve a soft knuckle on a
                // straight hand and a crest on a clenched fist.
                int index=adjoin(j,lroundf(u*24));
                V start=joint[index];
                const auto& target=section[17];
                V radial=target.x*s+target.y*(.951f*c);
                V endPoint=target.o+radial*(sizes[17]*1.026f);
                float distance=len(endPoint-start);
                float t=i/17.f,inv=1-t;
                float heel=std::clamp(distance,6*k,39*k);
                float tip=std::clamp(distance,8*k,36*k);
                V m0=palm.z*heel;
                V m1=target.z*tip;
                if(index>=72)m0*=.38f;
                V blend=mix(start,endPoint,smooth(t))+(m0*inv-m1*t)*inv*t;
                float flex=sat(1-dot(palm.z,target.z));
                blend+=palm.y*(k*(1.43f+2.14f*flex)*dorsal*sq(sinf(pi*t)))*
                    (.47f+.53f*c);
                if constexpr(highDetail){
                    float dome=bell((t-.273f)/.24f,s/.731f)*ss(0,.083f,t);
                    blend+=target.y*(k*dorsal*dome*(1.217f+.369f*flex));
                }
                p=blend;
            }
            if constexpr(highDetail){
                float warmth=.163f+swelling*5.59f+.42f*end+.37f*bell((v-4.87f)/.68f);
                V col=creaseTint(1.32f*crease,warmth,.472f*palmar);
                float crown=dorsal*bell((s-.082f*thumb)/.642f);
                col*=1.f+crown*V{.032f,.054f,.057f}*(pip+dip);
                col*=1.f-crown*bell((v-3.333f)/.171f)*V{.084f,.13f,.104f};
                col*=1+V{.039f,-.092f,-.085f}*bell((v-4.27f)/.83f)*ss(.014f,.868f,c);
                col*=1-.056f*sub;
                // On the collapsed end ring the U derivative is zero. Supply
                // the limiting pad normal, including for a thumb seen head-on.
                return Vertex(p,Paint(col,SKIN,.553f),Q{tau*u*8.6f,v*16,-.25f,j+thumb*.23f},i==rings?d:V{});
            }else{
                float warmth=.245f+swelling*6.31f+.611f*end;
                V col=creaseTint(1.09f*crease,warmth,.472f*palmar);
                // On the collapsed end ring the U derivative is zero. Supply
                // the limiting pad normal, including for a thumb seen head-on.
                return Vertex(p,Paint(col,SKIN,.553f),Q{tau*u*8.6f,t*96,0,0},i==rings?d:V{});
            }
        },true,-1);
        digitBase[j]=base;
        if(j==4)thenarPad(base,indices);

        // Inside a deep bend, a swept circle can run backwards through
        // its neighbour. Redistribute the compressed rows along the
        // joint bisector. Preserve the crease depth and outside arc.
        auto pick=[&](int u,int v)->Vertex&{return g.v[base+25*v+u];};
        auto hinge=[&](int joint,int lo,int mid,int hi){
            V center=bone[joint].xyz;
            V a=unit(center-bone[joint-1].xyz);
            V b=unit(bone[joint+1].xyz-center);
            float flex=ss(.985f,.945f,dot(a,b));
            if(flex<=0)return;
            V tangent=unit(a+b),up=unit(a-b);
            auto at=[&](int i){return highDetail?extent(i):i*.1f;};
            bool moved=false;
            for(int u=0;u<=24;u++){
                auto xyz=[&](int i)->V{return pick(u,i).p.xyz;};
                V lower=xyz(lo),upper=xyz(hi);
                float start=dot(lower-center,tangent);
                float end=dot(upper-center,tangent);
                float top=dot(xyz(mid)-center,up);
                if(top>0)continue;
                float span=end-start;
                float slope=span/(at(hi)-at(lo));
                float low=slope;
                for(int i=lo;i<hi;i++){
                    float v=dot(xyz(i+1)-xyz(i),tangent)/(at(i+1)-at(i));
                    low=std::min(low,v);
                }
                float ease=ss(6.f,-2.f,low)*flex*ss(0,-.4f*k,top);
                if(ease<=0)continue;
                moved=true;
                for(int i=lo+1;i<hi;i++){
                    float t=(at(i)-at(lo))/(at(hi)-at(lo));
                    V point=xyz(i)-center;
                    float y=dot((i<=mid?lower:upper)-center,up);
                    float s=i<=mid?(at(mid)-at(i))/(at(mid)-at(lo)):(at(i)-at(mid))/(at(hi)-at(mid));
                    float depth=mix(top,y,s*s*(1.41f-.41f*s));
                    V delta=tangent*(mix(start,end,t)-dot(point,tangent))+up*(depth-dot(point,up))*.82f;
                    pick(u,i).p.xyz+=delta*ease;
                }
            }
            if(!moved)return;
            for(int i=lo;i<=hi;i++)for(int u=0;u<=24;u++){
                auto& vert=pick(u,i);
                V du=pick((u+1)%24,i).p.xyz-pick((u+23)%24,i).p.xyz;
                V dv=pick(u,i+1).p.xyz-pick(u,i-1).p.xyz;
                vert.n.xyz=unit(cross(dv,du),vert.n.xyz);
            }
        };
        if(j!=4)hinge(1,13,20,highDetail?35:25);
        hinge(2,highDetail?35:25,highDetail?50:30,highDetail?65:35);

        if constexpr(highDetail){
            // A translucent nail and the surrounding skin use the same
            // cross-sections. The side walls turn down into a recessed groove.
            float half=j==4?.718f:j==3?.648f:j==1?.695f:j==2?.679f:.666f;
            float bed=3.364f+(j==4?.043f:0)+.029f*cosf(j*2.61f+thumb);
            float tip=4.737f+.034f*cosf(2.1f*j+thumb);
            auto nail=[&](float x,float t,float roll){
                float z=sq(x),edge=sq(sq(z));
                float v=mix(bed+.192f*z+.083f*edge,tip-.206f*z-.171f*edge,t);
                float idx=index(v);
                int i=int(idx);
                float f=idx-i;
                V o=mix(section[i].o,section[i+1].o,f);
                V right=unit(mix(section[i].x,section[i+1].x,f));
                V up=unit(mix(section[i].y,section[i+1].y,f));
                float radius=mix(sizes[i],sizes[i+1],f);
                float end=ss(3.21f,4.21f,v);
                float width=half-.055f*sq(1-t)+.061f*t-.061f*ss(.872f,1.f,t);
                float depth=.941f-.031f*end;
                float span=x*width;
                float central=ss(.21f,.52f,t)*ss(1,.65f,t);
                float arch=.067f+.008f*central+.0025f*sinf(23*x+.944f*t);
                float low=ss(.131f,.002f,t)*.059f+.032f*ss(.826f,1,t)*edge;
                low+=.029f*ss(.934f,1,t)+.051f*edge;
                float crown=depth*root(1-sq(span/(1+.021f*end)))+arch-low+roll;
                return o+right*(span*radius)+up*(crown*radius);
            };
            V plate=mix(skin,rgb(0xd79287),.535f);
            g.patch(34,36,[&](float u,float t){
                float x=2*u-1;
                float white=ss(.836f,.903f,t+.042f*sq(x)-.011f*sinf(7*x+j));
                white*=1-.38f*ss(.64f,1,fabsf(x));
                float halfmoon=1-ss(.132f,.239f,t+.29f*x*x);
                V tint=mix(plate,rgb(0xf5decd),.508f*white+.235f*halfmoon);
                float wall=ss(.789f,.981f,fabsf(x));
                tint*=1-.26f*wall-.24f*ss(.19f,0,t);
                tint*=1-V{.006f,.064f,.013f}*bell((t-.809f)/.058f);
                tint*=1+.009f*sinf(21*x+.97f*t);
                return Vertex(nail(x,t,0),Paint(tint,LIP,.325f),Q{x*r,t*15,-.375f,x});
            },false,-1);
            // The narrow soft roll at the base is continuous with the two
            // lateral folds. The last half millimetre of the nail stands clear.
            auto fold=[&](float x,float t,float q,float a){
                float bulge=bell((q-.34f)/.325f);
                float crease=.149f*bell((q-.076f)/.114f);
                V colour=mix(skin,creaseTint(0,1.83f,.29f),a);
                colour*=1-crease*a;
                V p=nail(x,t,(.067f*bulge-.062f*q-.009f)*a-.09f*(1-a));
                return Vertex(p,Paint(colour,SKIN,.49f),Q{x*r,t*15,-.375f,x});
            };
            g.patch(34,10,[&](float u,float t){
                float q=1-t;
                return fold((2*u-1)*(1+.043f*q),.021f-.091f*q,q,1);
            },false,-1);
            for(float side:{-1.f,1.f})g.patch(10,32,[&](float u,float v){
                float t=.914f*v;
                return fold(side*(.984f+.099f*u),t,u,ss(.914f,.783f,t)*ss(0,.04f,t));
            },false,-side);
        }else{
            // The nail bed follows the distal pad, with a cool translucent
            // crescent, a warm quick and a narrow, off-white free edge.
            V plate=mix(skin,rgb(0xebada5),.448f);
            g.patch(22,19,[&](float u,float t){
                float x=2*u-1;
                float v=mix(3.28f+.22f*sq(x),4.64f-.28f*sq(x),t);
                float idx=v*rings/6;
                int i=int(idx);
                float z=idx-i;
                V at=mix(section[i].o,section[i+1].o,z);
                V right=unit(mix(section[i].x,section[i+1].x,z));
                V up=unit(mix(section[i].y,section[i+1].y,z));
                float radius=mix(sizes[i],sizes[i+1],z);
                float width=mix(.614f,.676f,t);
                float height=(.984f-.218f*sq(x)-.048f*sq(t*2-1))*radius;
                float curl=.064f*bell((t-.049f)/.087f);
                V p=at+right*(x*radius*width)+up*(height+radius*curl);
                float pale=ss(.841f,.916f,t)*.349f+.109f*bell(x/.81f,t/.254f);
                V tint=mix(plate,rgb(0xf5dbca),pale);
                tint*=1-.137f*ss(.69f,1,fabsf(x))-.169f*ss(.22f,0,t);
                return Vertex(p,Paint(tint,LIP,.321f),Q{x*r,v*11,0,0});
            },false,-1);
        }
    }
    void build(const SleeveFit* fit=nullptr){
        size_t first=g.v.size();
        sweep(fit);web();
        for(int i=0;i<5;i++)finger(i);
        knuckles();
        if(indexSupport>0)for(size_t i=digitBase[0];i<digitBase[1];i++){
            auto& v=g.v[i];
            float h=v.p.y-indexSupport;
            if(h>=.12f)continue;
            // The same half-millimetre of yielding skin on either
            // tessellation. Keep a continuous slope into the flat pad.
            float slope=ramp(-.12f,.12f,h);
            v.p.y=indexSupport+.12f*slope*slope;
            v.n.xyz=unit(v.n.xyz*V{slope,1,slope},v.n.xyz);
        }
        if(fit&&atTable)restOnMaple(g,first);
    }
};
} // namespace jf
