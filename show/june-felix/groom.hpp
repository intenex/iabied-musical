#pragma once
#include "face.hpp"

namespace jf {
// A groom is a fan of partings, not a stack of shells. Wide section curves
// carry a fine strand shader. Smaller, individually tapered curves break the
// section edges and silhouette. All randomness is stable in follicle space.
struct Groom {
    const Head& h;
    Mesh& g;
    Dice rng{101};
    V base;
    V ends,top;
    float sway,lag;
    Groom(const Head& model,Mesh& m,V loose={},V bun={})
        :h(model),g(m),base(rgb(h.elder?0x716961:h.man?0x2f221c:0x271d1b)),
         ends(loose),top(bun),sway(loose.x),lag(loose.y){}
    Paint pigment(float scale){return Paint(base*scale,HAIR,.46f);}
    static V axis(V p){return unit((p-V{0,9,-12})*V{1.2f,.84f,1.f});}
    struct StrandSection {V p,d,u,v;float r;};
    void lock(const vector<Q>& keys,float flat=.54f,int strands=6,int n=29,V guide={},float gain=1){
        // Each parting is combed outwards from its middle, parallel
        // transporting a ribbon section so a wave cannot flip mid curl.
        vector<StrandSection> field(n+1);
        for(int j=0;j<=n;j++){
            Q q=spline(keys,float(j)/n);
            if(h.who==FELIX){
                float lift=ss(21,59,q.z)*ss(26,64,q.y)*ss(119,79,q.y);
                q.y+=lift*4.59f;q.z-=lift*2.08f;
            }
            field[j].p=q.xyz;field[j].r=std::max(q.w,.01f);
        }
        if(len(guide)<.1f)guide=axis(field[n/2].p);
        for(int sign:{-1,1}){
            V v=guide;
            for(int j=n/2;j>=0&&j<=n;j+=sign){
                auto& q=field[j];
                q.d=unit(field[std::min(j+1,n)].p-field[std::max(0,j-1)].p);
                q.u=unit(cross(v,q.d),X);
                v=q.v=unit(cross(q.d,q.u),Z);
            }
        }
        const float phase=rng.range(1,39);
        auto dye=pigment(rng.range(.79f,1.34f)*gain);
        Dice fiber{uint32_t(phase*1223491)+8131};
        float turn=fiber.range(-.24f,.25f);
        float whorl=fiber.range(2.36f,5.61f);
        for(int j=0;j<=n;j++){
            auto& q=field[j];
            float t=float(j)/n;
            float twist=turn*sinf(whorl*t+phase);
            q.u=rot(q.u,q.d,twist);
            q.v=rot(q.v,q.d,twist);
        }
        auto emit=[&](V p,V normal,V tangent,Paint pigment,float u,float v){
            V t=g.f.normal(tangent);
            Vertex pt(p,pigment,Q{u,v,t.x,t.y},normal);
            pt.c.w=t.z;
            return pt;
        };
        g.patch(strands<7?15:24,n,[&](float u,float t){
            int j=int(roundf(n*t));auto& q=field[j];
            float a=u*tau;
            float ca=cosf(a),sa=sinf(a);
            V radial=q.u*sa+q.v*(ca*flat);
            float waves=1+.056f*sinf(5*a+phase+t*4)+.028f*cosf(8*a+t*5);
            V p=q.p+radial*(q.r*waves);
            float dr=field[std::min(n,j+1)].r-field[std::max(0,j-1)].r;
            float length=std::max(.8f,len(field[std::min(n,j+1)].p-field[std::max(0,j-1)].p));
            V normal=unit(q.u*(sa*flat)+q.v*ca-q.d*(.5f*dr/length));
            return emit(p,normal,q.d,dye.tint(.72f+.28f*ss(.015f,.27f,t)),phase+u,t);
        },true,-1);
        // A second set of tapered individual fibres breaks the silhouette.
        // The cross section is a thin lenticular ribbon, feathered towards
        // the tip. It follows the same comb and keeps its own highlights.
        // Small locks sit proud of the comb, exposing a shadow line at
        // the join. A second population of single hairs parts from the
        // clump, then either rejoins it or breaks the silhouette.
        int fibers=std::max(6,int(strands*2.43f));
        for(int i=0;i<fibers;i++){
            float a0=(float(i)+fiber())/fibers*pi*1.37f-pi*.685f;
            bool bundle=i%6==1;
            bool stray=!bundle&&(i%4==2||i==0||i==fibers-1);
            float lift=fiber.range(.946f,1.154f),drift=fiber.range(-.338f,.338f);
            float loose=bundle?fiber.range(.64f,2.12f):
                        stray?fiber.range(2.28f,h.man?8.74f:7.4f):fiber.range(.14f,1.47f);
            float thick=bundle?fiber.range(.61f,1.34f):
                        stray?fiber.range(.093f,.205f):fiber.range(.127f,.32f);
            float wave=fiber.range(2.64f,8.8f),offset=fiber.range(0,tau);
            float breakoff=fiber.range(.34f,.943f);
            float noise=fiber.range(.2f,.92f);
            float travel=stray?fiber.range(.87f,1.083f):1.f;
            auto tone=pigment(fiber.range(.62f,1.72f)*gain*(stray?1.12f:1));
            int cuts=n>24?n*2/3+1:n;
            g.patch(bundle?4:2,cuts,[&](float u,float t){
                float k=std::min(1.f,t*travel)*n;
                int j=std::min(n-1,int(k));auto& l=field[j];auto& r=field[j+1];
                auto p=mix(l.p,r.p,k-j),d=mix(l.d,r.d,k-j),U=mix(l.u,r.u,k-j),V0=mix(l.v,r.v,k-j);
                p+=d*(fmaxf(t*travel-1,0)*76.4f);
                float rad=mix(l.r,r.r,k-j);
                float a=a0+drift*sinf(t*wave+offset);
                float sa=sinf(a),ca=cosf(a);
                V normal=unit(U*(sa*flat)+V0*ca);
                V axis=unit(U*ca-V0*(sa*flat));
                float puff=bell((t-breakoff)/.316f)*ss(0,.36f,t);
                float reach=(.64f*sinf(pi*t)+.5f*puff);
                V center=p+rad*(sa*U+ca*V0*(flat*lift))+loose*reach*
                    (normal+axis*(noise*cosf(t*wave+offset)+.21f*sinf(2.1f*t*wave)));
                float x=2*u-1;
                float size=thick*(.048f+.952f*ss(1,.72f,t)*ss(.0f,.21f,t));
                V edge=center+size*(axis*x+normal*(.68f*(1-x*x)));
                V flow=unit(d+axis*(cosf(t*wave+offset)*drift*.44f));
                return emit(edge,unit(normal+axis*x),flow,tone,phase+a0+u*(bundle?.036f:.004f),t);
            });
        }
        if constexpr(!highDetail)return;
        // Finer divided ends and individual strands catch the light
        // across the broadest sections of the comb. Angle and wave
        // phase are fixed at the follicle for the life of the shot.
        Dice single{uint32_t(phase*4947301.113f)+2119};
        int fineCount=std::max(5,int(1.97f*strands));
        for(int i=0;i<fineCount;i++){
            float angle=pi*1.124f*((i+single())/fineCount-.5f);
            float offset=single.range(-.255f,.255f);
            float wave=single.range(2.54f,9.88f);
            float bias=single.range(.18f,tau);
            float breakoff=single.range(.21f,.86f);
            float sweep=single.range(-.29f,.34f);
            float puff=single.range(.58f,1.82f);
            float height=single.range(.494f,1.44f)*(i==2?2.23f:1);
            float radius=single.range(.041f,.11f);
            float wavelet=single.range(-.138f,.173f);
            auto color=pigment(gain*single.range(.92f,2.22f));
            g.patch(1,std::max(12,n*2/3),[&](float u,float t){
                float k=t*n;
                int j=std::min(n-1,int(k));
                auto& l=field[j];auto& r=field[j+1];
                V U=mix(l.u,r.u,k-j),W=mix(l.v,r.v,k-j),d=mix(l.d,r.d,k-j);
                float theta=wave*t+bias;
                float a=angle+offset*sinf(theta)+wavelet*sinf(1.938f*theta+1.09f);
                float sa=sinf(a),ca=cosf(a);
                float phaseLift=bell((t-breakoff)/.21f);
                float open=ss(.026f,.206f,t)*ss(1,.862f,t);
                float outward=height*(.64f+puff*phaseLift)*open;
                float width=mix(l.r,r.r,k-j);
                V normal=unit(U*(sa*flat)+W*ca);
                V axis=unit(U*ca-W*(sa*flat));
                V core=mix(l.p,r.p,k-j)+width*(U*sa+W*(ca*flat));
                core+=outward*(normal+axis*(sweep*cosf(theta)));
                float v=2*u-1;
                V pos=core+axis*(v*radius*(.093f+.907f*open));
                V tangent=unit(d+axis*offset*.58f*cosf(theta));
                return emit(pos,unit(normal+axis*v*.483f),tangent,color,phase+angle+u*.00125f,t);
            });
        }
    }
    float line(float a)const{
        float q=fabsf(a);
        // Widow's peak, temples, sideburn in front of the ear and nape.
        static constexpr P data[]={{0,63},{.42,68},{.81,57},{1.02,44},{1.25,13},{1.36,-10},
            {1.52,4},{1.71,7},{1.9,-18},{2.1,-48},{2.55,-62},{pi,-63}};
        return profile(data,q)+(h.who==FELIX?4.46f*ss(1.03f,.4f,q):0)+1.4f*sinf(7*a)+.61f*sinf(18*a)+(h.elder?11*ss(1,.3f,q):0);
    }
    V dome(float a,float t,float lift=0)const{
        float low=line(a);
        float b=mix(asinf((low-6)/103.f),pi*.5f,t);
        float y=6+103*sinf(b);
        float co=cosf(b);
        float k=ss(0,.19f,t);
        float p=h.elder?3.4f:h.man?7.6f:11.f;
        float x=(80.6f+(h.elder?6.f:1.7f)+k*p)*co*sinf(a);
        float z=-9+(94.5f+k*p)*co*cosf(a);
        y+=p*sinf(b)*k;
        V pos={x,y,z};
        if(h.man&&!h.elder){
            float shingle=ss(-.13f,-.76f,cosf(a))*ss(47,-48,y);
            pos.z+=14.46f*shingle;pos.x*=1-.052f*shingle;
        }
        if(t<.115f){
            float sk=sinf(a)*h.width(low);
            V root=V{sk,low,h.contour(sk,low,cosf(a))};
            root-=axis(root)*(h.kid?1.97f:2.1f);
            pos=mix(root,pos,ss(-.016f,.115f,t));
        }
        return pos+lift*axis(pos);
    }
    void roots(){
        g.patch(142,46,[&](float u,float t){
            float a=(u-.5f)*tau;
            V p=dome(a,t,-.18f);
            // Keep the lining above the occipital ridge. The shorter
            // cut lies close enough to the skull for a sliver of skin
            // to show between two waves as the rim light passes.
            if(highDetail&&h.who==FELIX&&cosf(a)<-.12f&&p.y<20){
                float c=-root(1-sq(p.x/std::max(1.f,h.width(p.y))));
                float depth=h.contour(p.x,p.y,c)-1.94f;
                float miss=p.z-depth;
                float under=ss(-.19f,-.7f,cosf(a))*ss(19,4,p.y)*ss(.01f,.061f,t);
                p.z-=under*.5f*(miss+root(miss*miss+1.21f));
            }
            V d=g.f.normal(unit(dome(a,t+.008f)-dome(a,t-.008f)));
            auto q=Vertex(p,pigment(.84f),Q{u*10,t,d.x,d.y});
            q.c.w=d.z;
            return q;
        },true);
    }
    void sweep(){
        for(int j=0;j<36;j++){
            float a=tau*(float(j)/36-.5f)+rng.sym()*.033f;
            float k=rng.range(.9f,1.18f),shift=rng.sym()*.048f;
            vector<Q> c;
            for(int i=0;i<=8;i++){
                float t=float(i)/8;
                float dir=a+(.12f+shift+.51f*sinf(a))*sinf(pi*t);
                V p=dome(dir,t*mix(.61f,1.17f,ss(-1,.9f,cosf(a))));
                V goal=V{-6+17*sinf(a+.42f),102+12*cosf(a),-68+13*cosf(a)}+top;
                V normal=axis(p);
                p=mix(p,goal,ss(.46f,1,t));
                p+=normal*(6.f*sinf(t*pi)-2.8f*cosf(t*pi*.5f));
                c.push_back(four(p,(3.f+7.95f*powf(sat(sinf(pi*t)),.48f))*k));
            }
            lock(c,.39f,6,28,axis(c[2].xyz));
        }
    }
    void knot(V center,float radius){
        center+=top;
        Scope bun(g,Frame{center}.turn(Z,-.19f).turn(X,-.44f));
        g.oval({0,0,0},{radius*1.08f,radius*.86f,radius*.91f},pigment(.78f),44,30);
        for(int i=0;i<14;i++){
            float angle=tau*i/14+rng.sym()*.09f;
            V d=X*cosf(angle)+Z*sinf(angle),perp=cross(Y,d);
            float size=radius*rng.range(.89f,1.14f);
            float roll=rng.range(.49f,1.02f);
            vector<Q> keys;
            for(int j=0;j<=9;j++){
                float t=j/9.f,b=mix(-1.2f,2.06f,t);
                V v=rot(d,Y,roll*(t-.5f));
                V p=(v*(.44f+.62f*cosf(b))+.86f*Y*sinf(b)+.1f*perp*sinf(t*tau))*size;
                keys.push_back(four(p,size*(.125f+.165f*root(sinf(pi*t)))));
            }
            lock(keys,.59f,8,29,d,1.07f);
        }
        for(int i=0;i<17;i++){
            float a=rng.range(0,tau);
            V d=X*cosf(a)+Z*sinf(a);
            V root=radius*d*.46f;
            V p=radius*Y*rng.range(.64f,.93f)+root;
            V q=p+Y*rng.range(5,23)+cross(Y,d)*rng.range(-19,24);
            g.curve({four(root,.85f),four(p,.76f),four(q,.245f),four(q+17*d+Y*rng.range(-12,4),.03f)},pigment(rng.range(.85f,1.72f)),22,5,d);
        }
    }
    void fringe(){
        for(float s:{-1.f,1.f}){
            lock({Q{s*35,78,46,9},Q{s*58,61,52,17},Q{s*73,33,35,15},Q{s*78,3,26,7},Q{s*76,-17,24,.18f}},.68f,10,31,unit(s*X+Z));
        }
        // The dominant sweep passes over the right eyebrow, with a much
        // smaller counterweight falling in front of her left ear.
        lock({Q{34,75,51,4},Q{5,84,63,17},Q{-35,68,68,22},Q{-63,38,49,15},Q{-76,6,30,6},Q{-73,-9,28,.1f}},.59f,20,38,Z);
        lock({Q{31,81,53,4},Q{4,79,70,14},Q{-23,60,77,19},Q{-44,46,71,12},Q{-66,28,52,4},Q{-74,15,35,.13f}},.65f,21,41,Z);
        lock({Q{26,82,58,6},Q{13,78,74,13},Q{-4,61,83,14},Q{-29,42,81,8},Q{-51,29,68,2.7f},Q{-62,22,51,.1f}},.43f,19,37,Z,1.08f);
        lock({Q{29,78,64,3},Q{24,69,76,7},Q{12,54,83,6},Q{-5,39,85,4},Q{-23,31,82,.1f}},.48f,10,31,Z);
        lock({Q{28,80,56,8},Q{49,75,53,14},Q{70,52,40,19},Q{78,23,30,12},Q{78,-14,22,2},Q{73,-21,25,.1f}},.69f,16,39,unit(X+Z));
        lock({Q{29,82,60,4},Q{45,70,64,11},Q{59,53,59,13},Q{69,24,46,8.5f},Q{76,6,32,.15f}},.6f,14,32,unit(X+Z));
        // The part separates just above her eyebrow. Several fine
        // tendrils reverse direction on the way down to the temple.
        V loose=ends*.24f;
        lock({Q{32,78,63,2},Q{22,62,83,4.2f},Q{11,48,86,3.82f},
              Q{-8,35,88,2.21f},four(V{-29,26,83}+loose,.073f)},.61f,9,34,Z,1.21f);
        lock({Q{25,81,67,2},Q{11,66,83,4.63f},Q{-9,49,86,5.3f},
              Q{-37,34,79,2.97f},four(V{-62,17,64}+loose,.046f)},.48f,11,37,Z,.93f);
        lock({Q{34,81,52,3},Q{52,68,64,6.17f},Q{61,53,58,4.7f},
              Q{69,26,51,3.42f},four(V{74,4,43}+loose,.065f)},.57f,8,34,unit(X+Z),1.07f);
        lock({Q{-51,52,51,3},Q{-65,34,56,7},Q{-69,19,51,5},
              Q{-69,-4,43,3},four(V{-64,-22,48}+loose,.086f)},.68f,8,31,unit(Z-X),.81f);
        for(float s:{-1.f,1.f}){
            float l=s<0?1.f:.88f;
            V f=V{s,0,.65f};
            lock({Q{s*64,44,45,6},Q{s*72,21,39,10},Q{s*75,-5,31,9},Q{s*70,-28,37,6},
                Q{s*65+sway*.66f,-52*l,44+ends.z*.61f,3.2f},Q{s*68+sway,-75*l+lag,46+ends.z,.055f}},.57f,13,42,unit(f));
            lock({Q{s*77,11,29,4},Q{s*78,-7,25,4},Q{s*75,-29,28,3.1f},
                Q{s*70+sway,-46*l,34+.48f*ends.z,1.91f},Q{s*71+sway,-64*l+lag,41+ends.z,.044f}},.55f,6,28,unit(f));
            for(int j=0;j<6;j++){
                float x=s*rng.range(69,77);
                g.curve({Q{x,6,-36,.43f},Q{x,-26,-40,.35f},Q{x-s*10,-46,-37,.24f},Q{x-s*9+sway,-63+lag,-29,.04f}},pigment(rng.range(.9f,1.56f)),24,5);
            }
        }
    }
    // Fine curls that escape the broad parting. The ends are moved by
    // the same spring as the temple locks but trail a little farther.
    void wisps(){
        V shift=ends*V{.374f,.25f,.371f};
        lock({Q{32,78,67,1.37f},Q{17,71,87,4.35f},Q{2,53,90,3.15f},
              Q{-21,39,84,2.67f},four(V{-39,32,81}+shift,.055f)},.38f,8,35,Z,1.27f);
        lock({Q{15,75,76,.73f},Q{4,63,85,2.32f},Q{-8,52,87,2.3f},
              Q{-31,40,82,1.37f},four(V{-53,26,69}+shift,.04f)},.54f,5,26,Z,.83f);
        lock({Q{-46,48,69,2},Q{-63,37,64,4},Q{-70,22,53,3.29f},
              Q{-68,1,49,1.93f},four(V{-62,-13,54}+shift,.09f)},.54f,9,33,unit(Z-X));
        lock({Q{31,74,67,1},Q{36,67,75,3.83f},Q{48,56,73,2.08f},
              Q{62,29,62,1.32f},four(V{68,13,56}+shift,.043f)},.44f,6,35,Z,1.22f);
        for(int i=0;i<14;i++){
            float a=rng.sym(),v=rng.sym(),d=rng.sym();
            float size=rng.range(.112f,.283f);
            V from={16+a*9,69+2*a,81+5*v};
            V mid={-15+a*17,45+5*a+5*d,87+6*v};
            V tip=V{-35+23*a,27+6*d,82+6*v}+shift;
            g.curve({four(from,size*.4f),four(mix(from,mid,.46f)+V{3,-5,5},size),
                     four(mid,size*.72f),four(tip,.021f)},pigment(rng.range(.79f,1.45f)),22,4);
        }
        for(float s:{-1.f,1.f}){
            V normal=unit(s*X+.48f*Z);
            V end=ends*1.17f;
            lock({Q{s*71,19,44,2},Q{s*78,7,37,3.5f},Q{s*80,-14,27,1.83f},
                  four(V{s*72,-42,40}+end*.53f,1.16f),four(V{s*76,-58,42}+end,.08f)},
                  .46f,6,35,normal,1.18f);
            lock({Q{s*77,1,32,1},Q{s*73,-14,34,3.32f},Q{s*68,-32,41,2.37f},
                  four(V{s*62,-52,47}+end*.64f,1.36f),four(V{s*66,-67,44}+end,.04f)},
                  .43f,7,36,normal,.85f);
            // A few very light strands follow the neck, never the jaw.
            for(int i=0;i<10;i++){
                float x=s*(74+4*rng.sym()),z=29+7*rng.sym();
                V tip=V{x-13*s,rng.range(-83,-51),z+12}+end;
                float radius=rng.range(.081f,.239f);
                g.curve({Q{x,2,z,radius},Q{x+6*s,-23,z+2,radius},four(tip+V{-3*s,22,7},radius*.77f),
                         four(tip,.018f)},pigment(rng.range(.81f,1.41f)),19,4,normal);
            }
        }
    }
    void bunEnds(){
        // Imperfect cross-wind around the elastic and a short loop that
        // missed it. The free tips lag a little farther than the knot.
        V fly=top*1.23f+ends*.21f;
        lock({Q{3,107,-39,3},Q{-18,111,-29,7},Q{-41,102,-42,7},
                  Q{-56,103,-72,4.5f},Q{-57,124,-85,.06f}},.56f,8,32,unit(Z+Y));
        lock({Q{-21,130,-58,3},Q{-48,133,-51,9},Q{-62,117,-74,6},Q{-65,107,-104,3},
                  four(V{-74,98,-114}+fly,.12f)},.53f,7,25,unit(Z-X));
        for(int j=0;j<15;j++){
            float s=j%3==0?1.f:-1.f;
            float width=rng.range(.41f,1.89f),z=rng.range(-121,-41);
            V mid=V{s*38-14,121+rng.range(-6,8),z}+top;
            V tip=mid+V{s*rng.range(7,25),rng.range(-15,21),rng.range(-24,14)}+fly*.63f;
            g.curve({four(mid-X*21*s-Y*7,width),four(mid,width*.72f),four(mix(mid,tip,.55f)+Y*5,width*.41f),
                     four(tip,.04f)},pigment(rng.range(.72f,1.41f)),19,5,unit(Z-X*s),.71f);
        }
        // Neck wisps remain bound to the nape above the cardigan.
        for(float s:{-1.f,1.f}){
            V sway=ends*V{.63f,.31f,.59f};
            lock({Q{s*64,-6,-42,3},Q{s*69,-33,-49,3.9f},
                  Q{s*61,-52,-57,2.33f},four(V{s*53,-65,-53}+sway*.56f,1.8f),
                  four(V{s*49,-85,-46}+sway,.09f)},.51f,5,29,unit(s*X-Z),.72f);
            lock({Q{s*33,-9,-99,1},Q{s*27,-41,-97,5},Q{s*23,-51,-87,3},
                  four(V{s*18,-70,-68}+sway,.07f)},.69f,5,28,-Z);
        }
    }
    // Short hairs under the partings follow the occipital curve,
    // then leave it almost tangent to the neck. Fade their tips into
    // the skin at different heights. A separate seed keeps the comb
    // unchanged even when the number of fine hairs changes.
    void nape(){
        Dice fine{uint32_t(h.man?197866:823412)};
        int count=h.man?792:618;
        for(int i=0;i<count;i++){
            float a=1.857f+(tau-3.714f)*((i+fine())/count);
            auto wrap=[](float u){return remainderf(u,tau);};
            float q=wrap(a);
            float visibility=ss(1.842f,2.32f,fabsf(q));
            float slope=.116f*sinf(a*3+.22f)+.071f*sinf(a*13);
            float drift=.027f*fine.sym()+.018f*sinf(a*21);
            float edge=.457f+.543f*fine();
            float reach=visibility*(fine.range(-1.49f,6.92f)+(i%13==1?3.79f:0));
            float angle=a+drift;
            float y=line(wrap(angle));
            float x=h.width(y)*sinf(angle);
            V skin={x,y,h.contour(x,y,cosf(angle))};
            V radial=axis(skin);
            float offset=fine.range(-1.08f,2.17f);
            float wave=fine.range(-1.89f,2.46f);
            V across=unit(cross(Y,radial),X);
            V tip=skin-Y*reach+radial*offset+across*(wave+visibility*slope*43);
            V p0=dome(wrap(a-slope),.15f,edge*.62f);
            V p1=dome(wrap(a-.615f*slope),.094f,2.41f+offset*.54f);
            V p2=dome(wrap(a-.19f*slope),.051f,1.97f+offset*.47f);
            V p3=skin+radial*(1.13f+offset*.89f)+across*(.33f*visibility*slope*43);
            std::array<V,5> knots{p0,p1,p2,p3,tip};
            float size=fine.range(.056f,.188f)*(h.man?1.f:.86f);
            auto shade=pigment(fine.range(.76f,1.61f));
            if(i%5==2){
                g.tube(9,6,[&](float t){
                    V p=spline(knots,t);
                    return four(p-radial*(.94f+.83f*t),.014f+ss(.87f,.53f,t)*(.842f+.215f*wave));
                },pigment(.772f+.36f*edge),across,.68f);
            }
            g.tube(9,3,[&](float t){
                V p=spline(knots,t);
                float taper=ss(.04f,.32f,t)*ss(1,.63f,t);
                return four(p+ends*(.048f*t*t),.008f+taper*size);
            },shade,across,.82f);
        }
    }
    void waves(){
        // Sweep from the crown down to the nape in continuous arcs.
        // Set height independently of the temple line or curls crossing
        // the ear will get a kink. Both banks share a whorl at the back.
        auto scalp=[&](float a,float y,float lift){
            float angle=remainderf(a,tau);
            float b=asinf(std::clamp((y-6)/110.6f,-.99f,.99f));
            float shingle=ss(-.13f,-.76f,cosf(a))*ss(47,-48,y);
            V p={89.9f*cosf(b)*sinf(angle)*(1-.063f*shingle),y,-9+102.1f*cosf(b)*cosf(angle)+16.91f*shingle};
            float u=ss(line(angle)+.3f,line(angle)+25,y);
            float yy=std::clamp(y,-87.f,101.f);
            float x=h.width(yy)*sinf(angle);
            V root={x,yy,h.contour(x,yy,cosf(angle))};
            return mix(root,p,u)+axis(p)*lift;
        };
        for(int row=0;row<3;row++){
            int count=row==0?48:row==1?44:33;
            for(int i=0;i<count;i++){
                float a=mix(.84f,tau-.84f,(i+rng())/count);
                float b=remainderf(a,tau);
                float hairline=line(b);
                float low=std::max(-63.f,hairline)+rng.range(-.94f,5.6f);
                float high=110.4f;
                float bottom=row==0?low:row==1?mix(low,high,rng.range(.165f,.36f)):
                             mix(low,high,rng.range(.44f,.68f));
                float top=row==0?mix(low,high,rng.range(.56f,.675f)):
                             row==1?mix(low,high,rng.range(.77f,.94f)):high+rng.range(-4,4);
                float start=a-.156f-.346f*sinf(a)+.043f*sinf(5*a);
                float size=rng.range(6.4f,10.64f)+row;
                float height=rng.range(1.036f,4.9f)+1.88f*row;
                float ripple=rng.range(.067f,.172f)*(1-.51f*ss(1.17f,.89f,fabsf(b)));
                float wave=4.42f*a+.84f*row+rng.range(-.34f,.34f);
                float phase=rng.range(.025f,.116f);
                vector<Q> keys;
                for(int k=0;k<8;k++){
                    float t=k/7.f;
                    float angle=mix(start,a,t)+ripple*sinf(t*6.41f+wave)+phase*sinf(4.82f*t+.46f);
                    float y=mix(top,bottom,t)+3.1f*sinf(5*t+wave);
                    float radius=(.42f+size*powf(sat(sinf(t*pi)),.462f))*(1-.314f*ss(.67f,1,t));
                    float rise=height*sinf(t*pi)+1.92f*sinf(t*5.98f+wave)-3.6f*sq(2*t-1);
                    V p=scalp(angle,y,rise);
                    keys.push_back(four(p,radius));
                }
                lock(keys,.491f,4,23,axis(keys[4].xyz),row==2?1.03f:.83f);
            }
        }
        for(int i=0;i<9;i++){
            float x=i/8.f,z=44-91*x;
            float y=113-17*sq((x-.45f)*2)+rng.range(-4,4),k=rng.range(10,17);
            float shift=rng.range(-13,12);
            lock({Q{49,y-37,z,2},Q{32+shift,y-9,z+5,k},Q{7+shift,y+5,z-5,k+2},
                  Q{-27,y,z-14,k},Q{-53,y-21,z-19,12},Q{-61,y-47,z-24,.06f}},
                  .69f,8,28,Y);
        }
        // Loose waves along the forehead, curling away from the brow.
        lock({Q{-9,66,62,4},Q{-24,84,76,15},Q{-45,92,64,22},Q{-60,79,54,17},Q{-77,55,35,9},Q{-79,39,16,.1f}},.74f,16,32,unit(-X+Z));
        lock({Q{-38,61,53,3},Q{-51,74,63,11},Q{-69,65,50,13},Q{-78,47,37,8},Q{-83,39,14,.1f}},.7f,12,33,unit(-X+Z));
        lock({Q{0,63,56,8},Q{-16,78,78,18},Q{-5,103,71,22},Q{21,111,50,22},Q{46,101,28,16},Q{71,79,0,4},Q{77,64,-18,.1f}},.86f,21,41,unit(Z+Y));
        lock({Q{12,63,65,3},Q{1,78,84,11},Q{-3,94,78,12},Q{13,107,65,10},Q{46,113,48,3},Q{58,119,26,.08f}},.64f,11,35,unit(Z+Y));
        lock({Q{18,66,57,4},Q{31,84,74,15},Q{47,82,67,17},Q{66,69,49,15},Q{78,57,28,11},Q{84,59,8,.16f}},.78f,19,37,unit(X+Z));
        lock({Q{28,68,58,4},Q{42,80,68,11},Q{61,71,54,13},Q{66,55,49,9},Q{64,39,51,.14f}},.64f,14,32,unit(X+Z));
        lock({Q{28,73,63,3},Q{44,78,72,5},Q{53,70,66,5},Q{55,59,64,1.87f},Q{57,51,58,.06f}},.71f,9,31,Z);
        lock({Q{25,71,44,2},Q{43,96,52,15},Q{64,86,47,17},Q{77,68,25,12},Q{84,73,6,4},Q{83,81,1,.07f}},.74f,11,29,X);
        lock({Q{19,59,57,2},Q{24,77,69,13},Q{15,92,78,15},Q{-4,100,85,10},Q{-21,91,82,5},Q{-25,84,76,.22f}},.79f,16,36,Z);
        lock({Q{15,60,61,5},Q{22,74,73,13},Q{36,87,68,12},Q{55,88,55,8},Q{72,77,30,.23f}},.58f,12,32,Z,.84f);
        for(float s:{-1.f,1.f}){
            lock({Q{s*49,65,39,5},Q{s*69,49,43,12},Q{s*78,19,27,10},Q{s*79,2,20,6},Q{s*77,-14,18,.49f}},.47f,9,28,s*X);
            lock({Q{s*52,55,42,3},Q{s*66,46,48,8},Q{s*72,27,41,6},Q{s*74,17,36,4},
                  Q{s*76,5,31,.18f}},.49f,6,28,unit(s*X+Z),.93f);
            for(int j=0;j<24;j++){
                float a=s*rng.range(1.12f,1.372f);
                float y=line(a)-rng.range(0,5.1f);
                float x=h.width(y)*sinf(a);
                V start={x,y,h.contour(x,y,cosf(a))};
                V n=axis(start);
                float w=rng.range(.23f,.57f);
                g.curve({four(start+n*.19f-Y*1.9f,.04f),four(start+n*1.6f+Y*3.3f,w),
                         four(start+n*2.f+Y*9.6f+Z*2,w*.83f),four(start+n+Y*22+Z*4,.08f)},pigment(rng.range(.61f,1.16f)),11,4);
            }
            lock({Q{s*46,66,46,4},Q{s*66,64,47,10},Q{s*79,45,34,12},
                  Q{s*85,29,16,10},Q{s*82,15,2,4},Q{s*79,11,-8,.16f}},.58f,9,23,s*X,.82f);
            lock({Q{s*62,44,38,3},Q{s*75,36,41,7},Q{s*82,27,32,5},
                  Q{s*78,18,30,.12f}},.57f,7,23,s*X,.84f);
        }
        frontCurls();
        for(int j=0;j<12;j++){
            float x=rng.range(-59.f,43.f),y=121-17*sq(x/55)+rng.range(-2,9);
            float z=rng.range(-37,38),d=rng.range(-9,11);
            float r=rng.range(1.07f,3.34f);
            lock({Q{x-16,y-28,z,1},Q{x-17,y-5,z+9,r*1.37f},
                  Q{x-2,y+3,z+5,r},Q{x+12,y+4+d,z-2,r*.43f},
                  Q{x+22+top.x,y+8+d+top.y,z+top.z-3,.05f}},
                  .56f,5,23,Y,.87f);
        }
        for(int j=0;j<7;j++){
            float k=rng.range(-38,46),a=rng.range(96,116),w=rng.range(1.2f,3.7f),s=j%2?-1:1;
            lock({Q{k-17*s,a-17,27,w},Q{k-6*s,a+2,38,w*1.66f},Q{k+8*s,a+11,30,w*.75f},Q{k+29*s,a+9+rng.sym()*8,24,.18f}},.48f,4,26,Y);
        }
    }
    void frontCurls(){
        // Broken forelock, the lift at the part, a small reversed hook
        // on the temple and a softer curl that catches the under-light.
        V bent=top*.61f+ends*.28f;
        lock({Q{27,61,58,2},Q{34,75,77,7},Q{42,68,76,5},
              Q{43,57,77,3.8f},four(V{47,49,72}+bent,.12f)},.65f,9,29,Z);
        lock({Q{54,69,58,2},Q{62,65,62,8},Q{64,55,61,4.19f},
              four(V{61,42,61}+bent,.12f)},.52f,7,21,Z,.92f);
        lock({Q{8,66,67,2},Q{19,83,87,9},Q{41,87,79,9},Q{62,76,62,6},
              Q{69,67,54,.18f}},.53f,11,27,Z);
        lock({Q{-17,60,61,1.1f},Q{-21,75,81,9},Q{-12,90,87,10},
              Q{6,92,90,8},Q{19,83,88,5},four(V{25,72,79}+bent*.52f,.076f)},.64f,13,31,Z,1.18f);
        lock({Q{-21,65,69,2},Q{-16,76,89,4},Q{-6,81,94,4},
              Q{5,77,93,2},Q{11,69,85,.11f}},.53f,6,25,Z);
        lock({Q{-51,68,51,2},Q{-48,83,74,7},Q{-31,95,81,9},
              Q{-8,110,79,7},Q{13,118,64,4},four(V{24,132,51}+top,.12f)},.57f,11,33,unit(Z+Y));
        lock({Q{21,77,62,1},Q{37,103,68,7},Q{52,112,56,5},Q{66,110,47,3},Q{78,114,33,.1f}},
              .56f,8,24,unit(Z+Y));
        lock({Q{-33,68,62,1},Q{-52,78,70,9},Q{-64,72,62,7},Q{-74,60,48,3},Q{-79,46,33,.12f}},
              .66f,8,28,unit(Z-X));
    }
    // Short, fine growth tracks the skull before it lifts into the long
    // waves. Partings share a bend and a root height, with shorter hairs
    // slipping under their neighbours at the widow's peak.
    void babyHair(){
        Dice tuft{0xc78412};
        for(int group=0;group<241;group++){
            float centre=tuft.range(-1.21f,1.21f);
            float layer=tuft.range(-3.2f,1.5f);
            float comb=-.031f+.116f*sinf(3.67f*centre)+.052f*sinf(7.81f*centre)+tuft.sym()*.046f;
            float arch=tuft.range(.67f,3.04f);
            for(int j=0;j<6;j++){
                float a=centre+tuft.sym()*.027f;
                float start=line(a)+layer+tuft.sym()*1.71f-1.51f*sq(cosf(3.9f*a));
                float radius=tuft.range(.061f,.174f);
                float length=tuft.range(6.2f,14.6f);
                float drift=comb+tuft.sym()*.028f;
                float bow=tuft.sym()*.021f;
                float lift=arch+tuft.range(.1f,1.04f);
                auto shade=pigment(tuft.range(.94f,2.18f));
                auto knot=[&](float t){
                    float angle=a+drift*t+bow*sinf(t*pi);
                    float v=start+length*t;
                    float x=h.width(v)*sinf(angle);
                    V p={x,v,h.contour(x,v,cosf(angle))};
                    return p+axis(p)*(-.047f+.49f*t+lift*t*t);
                };
                std::array<V,4> curl{knot(0),knot(.33f),knot(.67f),knot(1)};
                g.tube(6,3,[&](float t){
                    float size=.013f+radius*ss(-.09f,.61f,t)*(1-.66f*sq(t));
                    return four(spline(curl,t)+ends*(.058f*t*t),size);
                },shade,X);
            }
        }
    }
    void hairline(){
        // Soft irregular roots on the temples rather than a hard cut.
        for(float s:{-1.f,1.f})for(int i=0;i<105;i++){
            float a=s*rng.range(.02f,1.366f);
            float y=line(a)+rng.range(-4.7f,1.83f);
            float x=h.width(y)*sinf(a);
            V start={x,y,h.contour(x,y,cosf(a))};
            V n=axis(start),t=unit(cross(n,Y));
            float w=rng.range(.062f,highDetail?.169f:.28f);
            float drift=rng.range(-1,4)*s;
            V air=ends*.17f;
            g.curve({four(start+n*.12f,.029f),four(start+n*.84f+Y*1.37f+t*drift*.31f,w),
                four(start+n*3.64f+Y*5.72f+t*drift,w*.83f),
                four(start+n*3.77f+Y*14+t*drift*2+air,.022f)},pigment(rng.range(.72f,1.51f)),11,4,t);
        }
        V free=top*.44f+ends*.23f;
        lock({Q{9,75,68,.81f},Q{25,88,84,7},Q{35,85,85,6.55f},
              Q{46,72,77,3.5f},four(V{56,70,70}+free,.087f)},.54f,9,29,Z,1.23f);
        lock({Q{-16,74,74,1.4f},Q{-26,81,88,5.21f},Q{-40,80,81,4},
              Q{-53,68,67,2.84f},four(V{-54,54,64}+free,.071f)},.46f,8,28,unit(Z-X*.56f),1.05f);
        lock({Q{-17,74,67,1.86f},Q{-16,67,78,3.69f},Q{-7,66,81,4},
              Q{3,73,87,3.42f},Q{13,89,84,1.35f},four(V{32,96,74}+free,.049f)},.61f,7,26,Z);
        lock({Q{41,73,61,1.61f},Q{50,76,75,4.7f},Q{58,69,72,4.24f},
              Q{60,53,62,1.63f},four(V{66,47,52}+free,.076f)},.44f,9,28,unit(X+Z));
    }
    // Short growth where the longer locks meet the skin. Work in the
    // surface coordinates of the head so that a raised brow cannot
    // detach the first few millimetres of a hair from the forehead.
    void temples(){
        Dice fine{161783};
        for(float s:{-1.f,1.f}){
            for(int i=0;i<237;i++){
                float b=fine.range(.941f,1.562f);
                float a=s*b;
                float y=line(a);
                float fringe=fine.range(-6.74f,3.48f);
                if(h.man&&b>1.19f&&b<1.43f)fringe-=3.13f;
                float rootY=y+fringe;
                float len=fine.range(7.1f,19.8f);
                float bend=fine.range(-.083f,.032f);
                float radius=fine.range(.082f,.311f)*(h.man?1.f:.761f);
                float lift=fine.range(.68f,3.84f);
                auto dye=pigment(fine.range(.69f,1.73f));
                auto pos=[&](float t){
                    float angle=a+s*bend*t;
                    float v=rootY+t*len;
                    float x=h.width(v)*sinf(angle);
                    V origin={x,v,h.contour(x,v,cosf(angle))};
                    float offset=.01f+.3f*t+lift*(.544f*t+.456f*ss(0,.51f,t));
                    return origin+axis(origin)*offset;
                };
                std::array<V,4> arc{pos(0),pos(.33f),pos(.66f),pos(1)};
                g.tube(7,3,[&](float t){
                    float size=.028f+radius*sinf(pi*t*.886f);
                    return four(spline(arc,t)+ends*(.09f*t*t),size);
                },dye,X);
            }
            if(!h.man)continue;
            // Snap the sideburn into three overlapping partings. The
            // forward edge is fine and uneven. Leave the helix exposed.
            V normal=unit(s*X+.38f*Z);
            lock({Q{s*69,53,37,3},Q{s*77,33,34,7},Q{s*78,16,26,8},
                  Q{s*77,3,20,5.1f},Q{s*76,-13,18,.079f}},.43f,12,27,normal,.84f);
            lock({Q{s*65,49,49,2},Q{s*72,36,42,4.12f},Q{s*76,25,34,5.34f},
                  Q{s*75,11,29,3.56f},Q{s*76,-5,26,.04f}},.42f,10,27,normal);
            lock({Q{s*75,16,24,3},Q{s*78,6,20,4.13f},Q{s*77,-7,16,1.91f},
                  Q{s*76,-16,15,.084f}},.39f,7,19,normal,.843f);
            for(int i=0;i<26;i++){
                float shift=fine.range(-5.67f,5.67f);
                float y=fine.range(-17.8f,-5.8f);
                float r=fine.range(.096f,.34f);
                g.curve({Q{s*74,22,26+shift,r*.73f},Q{s*79,11,23+shift,r},
                        Q{s*77,1,21+shift,r*.91f},Q{s*75,y,16+shift,.021f}},pigment(fine.range(.633f,1.52f)),11,4,normal);
            }
        }
    }
    void crop(){
        // Okafor's closely cut grey coils. Fit the cap to the same skull
        // as the expression mesh. The edge drops into the sideburns.
        auto cap=[&](float a,float t){
            static constexpr P hairline[]={{0,63},{.48,66},{.73,55},{.96,44},
                {1.13,33},{1.31,8},{1.39,-17},{1.51,9},{1.72,10},{1.86,-4},
                {2.1,-43},{2.6,-54},{pi,-54}};
            float edge=profile(hairline,fabsf(a))+1.23f*sinf(a*11)+sinf(a*31);
            float y=mix(edge,107.995f,1-sq(1-t));
            float x=sinf(a)*h.width(y);
            V p={x,y,h.contour(x,y,cosf(a))};
            V n=axis(p);
            float volume=-.35f+ss(0,.092f,t)*(7.41f+1.8f*ss(0,.94f,t));
            return p+n*(volume+.47f*cosf(37*a+32*t)*ss(1,.74,t));
        };
        g.patch(162,58,[&](float u,float t){
            V p=cap((u-.5f)*tau,t);
            return Vertex(p,Paint(0x66625e,BEARD,.81f),Q{p.x+.51f*p.z,p.y-.49f*p.z,-2,0});
        },true);
        for(int j=0;j<7496;j++){
            float a=rng.range(-pi,pi),t=rng.range(.027f,.945f);
            V o=cap(a,t),n=axis(o);
            V x=unit(cross(n,Y)),z=cross(n,x);
            float length=rng.range(1.8f,4.f);
            float offset=rng.range(0,tau);
            float r=rng.range(.33f,.88f);
            V dye=mix(rgb(0x4a4442),rgb(0xa7a5a2),rng());
            g.tube(5,3,[&](float u){
                float theta=offset+4.56f*u;
                V d=x*(1.42f*cosf(theta))+z*(1.4f*sinf(theta)-2.3f*u);
                return four(o+n*(length*u-.46f)+d,r*(1-.7f*u*u));
            },Paint(dye,BEARD,.85f),x);
        }
    }
    void build(){
        if(h.elder){crop();return;}
        roots();
        if constexpr(highDetail)nape();
        if(h.man){
            waves();hairline();
            if constexpr(highDetail)babyHair();
            temples();
        }
        else{
            sweep();
            if(h.kid){
                for(float s:{-1.f,1.f}){
                    V center={s*74,81,-38};
                    V side=unit(V{s,.85f,-.17f});
                    g.oval(center-side*19,{29,28,27},Paint(0xe46652,JERSEY),28,16);
                    knot(center+side*7,37);
                    lock({Q{s*62,48,41,6},Q{s*76,17,33,8},Q{s*79,-12,26,6},
                        Q{s*73,-28,30,3},Q{s*77+sway*.7f,-42,34,.14f}},.57f,9,26,unit(s*X+Z));
                }
                for(int i=0;i<11;i++){
                    float a=(i-5)/5.f;
                    float end=34+sq(a)*8+rng.range(-2.3f,2.1f);
                    V left={50*a,end+17,77-21*sq(a)};
                    V tip={55*a+6,end,82-25*sq(a)};
                    lock({Q{a*23,89,39,4},Q{a*36,76,59,11},four(left,10),
                          four(tip,6),four(tip+V{2,-3,1},.04f)},.57f,8,26,Z);
                }
                for(int j=0;j<2;j++){
                    V p={54.f+j*2,49.f-j*7,65.f-j*2};
                    g.rod(p,p+V{13,3,-12},2.62f,Paint(j?0x37a6ae:0xea7853,GLAZE,.44f));
                }
                return;
            }else knot({-16,123,-76},41.f);
            fringe();
            bunEnds();
            wisps();temples();
        }
    }
};
} // namespace jf
