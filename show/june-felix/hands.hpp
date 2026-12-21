#pragma once
#include "performance.hpp"

namespace jf {
inline float rolledCuff(Role who){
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
    uint32_t palmBase=0,digitBase[4]{};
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
        for(int pass=0;pass<6;pass++){
            for(int i=0;i<count;i++){
                auto& near=around[i];
                V avg{};
                for(int m=0;m<near.n;m++)avg+=p[near.to[m]];
                sum[i]=mix(p[i],avg/float(near.n),strength[i]);
            }
            p=sum;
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
        for(int slot=0;slot<3;slot++){
            V dorsal=joint[(64+slot*8)%72],ventral=joint[44-8*slot];
            for(int i=1;i<4;i++){
                float angle=pi*.25f*i;
                joint[72+slot*3+i-1]=mix(dorsal,ventral,.5f-.5f*cosf(angle))
                     +palm.z*(17.38f*k*sinf(angle));
            }
        }
    }
    void web(){
        // A thenar eminence and saddle-shaped web run continuously from
        // the heel to the inside of the thumb. Both boundaries move with
        // their respective bones, including the adducted pinch.
        auto& b=digits[4];
        auto& a=digits[0];
        V start=wrist.at({0,-3*k,5*k});
        std::array<V,5> inner={start,mix(wrist.o,center,.31f)-palm.y*6.6f*k,
            mix(center,a[0].xyz,.38f)-palm.z*(25*k)-palm.y*(6.46f*k),
            a[0].xyz-palm.z*(16*k)-palm.x*(thumb*3*k),a[0].xyz};
        std::array<V,5> outer={start,b[0].xyz,mix(b[0].xyz,b[1].xyz,.53f),
                              mix(b[1].xyz,b[2].xyz,.1f),mix(b[1].xyz,b[2].xyz,.49f)};
        g.patch(36,32,[&](float u,float t){
            V a=spline(inner,t),d=spline(outer,t);
            float s=cosf(tau*u),v=sinf(tau*u);
            float q=.5f+.5f*s;
            float arch=ss(.63f,1,t)*root(1-sq(s));
            float thick=(9.87f+2.18f*bell((t-.47f)/.227f)-5.86f*ss(.51f,1,t))*ss(0,.32f,t);
            thick*=root(1-sq(ss(.88f,1.f,t)));
            V n=unit(cross(d-a,palm.z)*(-thumb),palm.y);
            n=unit(mix(palm.y,n,.73f));
            V p=mix(a,d,q)+n*((v-.042f)*k*thick)-palm.z*(arch*k*9.91f);
            float fold=bell((t-.399f-.058f*s)/.032f)*ss(-.21f,-.68f,v);
            return Vertex(p,Paint(creaseTint(fold,.21f,ss(.16f,-.86f,v)),SKIN,.574f),highDetail?Q{u*93,65*t,-.125f,v}:Q{u*93,65*t,0,0});
        },true,thumb);
    }

    void finger(int j){
        const auto& bone=digits[j];
        V d=unit(bone[3].xyz-bone[2].xyz);
        float r=bone[3].w;
        // A rounded pad with a flatter dorsal face at the distal joint.
        // Carry the nail frame up the same curve as the skin.
        std::array<Q,7> pts;
        // The thumb starts inside the thenar pad. Keep the root
        // buried when the thumb opens to oppose the fingers.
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
            if constexpr(highDetail){
                // Finish the pad as a tangent half ellipsoid. A separate
                // end-cap formed a ridge under the free edge in a macro lens.
                if(i>=80){
                    float q=(extent(i)-4)*.5f;
                    float angle=.5f*pi*q*(.77f+.23f*q);
                    section[i].o=bone[3].xyz+d*(r*1.112f*sinf(angle));
                    float slope=std::clamp(.822f-bone[2].w*1.033f/r,-.61f,-.04f);
                    sizes[i]=r*(1.049f*std::max(0.f,cosf(angle))+.47f*slope*q*sq(1-q));
                }
            }else{
                if(t>=5.f/6){
                    float q=t*6-5;
                    float step=.6f*q+.4f*sinf(1.571f*q);
                    section[i].o=bone[3].xyz+d*(r*(.695f+.417f*step));
                    sizes[i]=r*.822f*root(1-sq(step));
                }
            }
            up=f.y;
        }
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
                if(index>=72)m0*=.51f;
                V blend=mix(start,endPoint,smooth(t))+(m0*inv-m1*t)*inv*t;
                float flex=sat(1-dot(palm.z,target.z));
                blend+=palm.y*(k*(1.43f+2.14f*flex)*dorsal*sq(sinf(pi*t)))*
                    (.47f+.53f*c);
                if constexpr(highDetail){
                    float dome=bell((t-.273f)/.24f,s/.731f)*ss(0,.083f,t);
                    blend+=target.y*(k*dorsal*dome*(1.217f+.369f*flex));
                }
                p=mix(blend,p,ss(13.f,17.f,i));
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
        if(j!=4)digitBase[j]=base;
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
