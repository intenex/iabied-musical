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
                float crown=ss(62,124,q.y);
                float bank=ss(27,75,fabsf(q.x))*ss(59,-5,q.z)*ss(5,43,q.y);
                float eyebrow=ss(46,78,q.z)*ss(105,71,q.y)*ss(63,20,fabsf(q.x));
                float temple=ss(63,85,fabsf(q.x))*ss(44,14,q.y)*ss(-7,23,q.z);
                float front=ss(83,61,q.x)*ss(2,17,q.x)*ss(29,61,q.z)*ss(69,45,q.y);
                float part=ss(-25,-76,q.x)*ss(1,54,q.z)*ss(20,71,q.y);
                float hook=ss(18,41,q.x)*ss(76,58,q.x)*ss(51,74,q.z)*ss(83,57,q.y);
                float back=ss(-18,-91,q.z)*ss(-23,37,q.y);
                q.z+=2.24f*front-7.07f*temple-7.16f*part+10.16f*back;
                q.x+=part*3.13f+hook*3.19f+front*.71f;
                q.y+=front*(3.27f-1.62f*ss(48,54,q.x))+.653f*part;
                q.y+=4.91f*temple*ss(-12,33,q.y)+7.41f*eyebrow-2.19f*temple;
                q.w*=1-.127f*temple-.067f*part-.153f*hook;
                q.x*=1-.053f*bank;
                q.y-=4.76f*crown;
                q.w*=1-.114f*crown-.078f*bank;
                // The curl bends back into the forelock. A broad base
                // near the part and a thinner lip keep the curl readable
                // all the way round to a profile.
                float fringe=ss(45,82,q.y)*ss(86,41,fabsf(q.x));
                float relief=std::max(0.f,q.z-68.4f);
                q.z-=relief*(.24f+.227f*fringe);
                q.x-=ss(48,86,q.z)*ss(39,9,fabsf(q.x))*ss(101,69,q.y)*3.21f;
                float right=ss(78,98,q.x)*ss(64,101,q.y);
                q.z-=right*14.26f;
                q.y+=right*5.86f;
                q.y-=ss(-2,-22,q.y)*ss(38,67,fabsf(q.x))*ss(-19,6,q.z)*1.86f;
            }else if(h.who==JUNE){
                // Keep the crown full behind the ear, but leave the
                // temple flat. The anchor of a side curl stays at skin.
                float bun=ss(86,130,q.y)*ss(-27,-65,q.z);
                float rear=ss(-11,-78,q.z)*ss(118,35,q.y)*ss(-83,-31,q.y);
                float fringe=ss(61,82,q.z)*ss(88,39,q.y);
                float parted=ss(-9,17,q.x)*ss(48,24,q.x);
                float temple=ss(30,69,q.x)*ss(-13,34,q.z)*ss(99,66,q.y);
                float bottom=ss(-2,-50,q.y)*rear;
                float high=ss(11,48,q.y)*rear;
                q.z-=8.52f*rear-12.76f*bottom+5.53f*high;
                q.y+=.26f*rear-2.81f*bun;
                q.x+=1.12f*bun;
                q.x*=1-.067f*bottom+.021f*high;
                float lifted=ss(-66,-44,q.x)*ss(15,-18,q.x)*ss(18,38,q.y);
                q.y+=fringe*(7.21f*parted+.37f+3.81f*lifted);
                q.z-=fringe*(1.73f+3.28f*parted);
                q.x-=fringe*(2.64f+3.02f*parted)+temple*4.61f;
                q.w*=1-.151f*fringe-.013f*bun+.027f*rear-.097f*temple;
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
            if(h.kid||h.elder)return emit(p,normal,q.d,dye.tint(.72f+.28f*ss(.015f,.27f,t)),phase+u,t);
            // Comb the reflection around the actual curved section. A
            // centre-line tangent would catch the key across the full
            // width, joining adjacent locks into a single large highlight.
            auto radialAt=[&](int i){
                auto& station=field[i];
                return station.r*(station.u*sa+station.v*(ca*flat));
            };
            V drad=radialAt(std::min(n,j+1))-radialAt(std::max(0,j-1));
            V flow=unit(q.d+drad*(.537f/length));
            float part=.47f+.53f*powf(fabsf(ca),.51f);
            float tip=.763f+.237f*ss(1,.836f,t);
            Paint veil=dye.tint(part*tip*(.39f+.61f*ss(.016f,.279f,t)));
            veil.rough=.26f+.19f*fabsf(ca);
            return emit(p,normal,flow,veil,phase+u,t);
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
        if(h.who==JUNE){
            static constexpr P temples[]={{0,66},{.5f,68},{.95f,53},{1.19f,26},
                {1.31f,5},{1.43f,17},{1.62f,23},{1.83f,13},{1.95f,-9},
                {2.18f,-41},{2.51f,-55},{pi,-57}};
            return profile(temples,q)+1.13f*sinf(9*a)+.41f*sinf(17*a);
        }
        if(h.who==FELIX){
            static constexpr P hairline[]={{0,71.47f},{.276f,73.14f},{.55f,71.89f},{.752f,68},
                {.925f,56.19f},{1.092f,34.41f},{1.27f,10.28f},{1.396f,-16.34f},{1.56f,6},
                {1.77f,8},{1.94f,-24},{2.17f,-49},{2.5f,-61},{pi,-63}};
            return profile(hairline,q)+.867f*sinf(7*a)+.39f*sinf(17*a);
        }
        return profile(data,q)+1.4f*sinf(7*a)+.61f*sinf(18*a)+(h.elder?11*ss(1,.3f,q):0);
    }
    V dome(float a,float t,float lift=0)const{
        if(h.who==JUNE)return comb(a,t,lift);
        float low=line(a);
        float b=mix(asinf((low-6)/103.f),pi*.5f,t);
        float y=6+103*sinf(b);
        float co=cosf(b);
        float k=ss(0,.19f,t);
        float p=h.elder?3.4f:h.man?4.34f:11.f;
        float x=(80.6f+(h.elder?6.f:1.7f)+k*p)*co*sinf(a);
        float z=-9+(94.5f+k*p)*co*cosf(a);
        y+=p*sinf(b)*k;
        V pos={x,y,z};
        if(h.man&&!h.elder){
            float shingle=ss(-.13f,-.76f,cosf(a))*ss(47,-48,y);
            pos.z+=14.46f*shingle;pos.x*=.951f-.043f*shingle;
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
    // The swept sections all finish at the same tie behind the crown.
    // Work on an ellipsoid to let the hair turn around the skull, including
    // the short, nearly horizontal runs just behind each ear.
    static V tieAxis(){return unit(V{-.207f,.694f,-.706f});}
    V comb(float a,float t,float extra=0)const{
        float y=line(a);
        float x=sinf(a)*h.width(y);
        V root={x,y,h.contour(x,y,cosf(a))};
        V radii={84.35f,114.f,99.34f},center={0,7,-9};
        V from=unit((root-center)/radii),to=tieAxis();
        float arc=acosf(std::clamp(dot(from,to),-1.f,1.f));
        V crosswise=unit(cross(from,to));
        V u=rot(from,crosswise,t*arc);
        float pull=sinf(t*pi);
        float torque=.021f+.186f*sinf(a)+.068f*sinf(a*3+.34f);
        u=rot(u,to,torque*pull);
        float crest=ss(.56f,.99f,u.y)*ss(-.85f,.16f,u.z);
        float part=ss(.21f,.81f,u.y)*ss(.13f,.76f,u.z);
        V p=center+radii*u;
        float back=ss(-.06f,-.77f,u.z)*ss(18,-35,p.y);
        p.y+=7.28f*back;
        p.z+=3.37f*back;
        p.x*=1.f-.073f*back;
        p.y+=crest*4.89f-part*3.87f;
        p.z-=part*6.78f;
        V normal=unit(u/radii);
        float lift=ss(.0f,.239f,t);
        p=mix(root-2.6f*axis(root),p,lift)+normal*extra;
        p+=top*ss(.58f,.969f,t);
        return p;
    }
    // Sweeps above the ear start out nearly horizontal and turn up on
    // the back of the skull. Vary their widths independently at the tie.
    void sideRolls(){
        for(float s:{-1.f,1.f}){
            V outward=unit(s*X-Z*.317f),behind=unit(s*X-Z*.78f);
            V travel=top*.73f;
            auto end=[&](float x,float y,float z,float r){
                return four(V{s*x,y,z}+travel,r);
            };
            lock({Q{s*62,31,35,2},Q{s*75,34,24,15},Q{s*81,46,-4,15.9f},Q{s*76,63,-31,16},
                Q{s*61,85,-52,11},end(39,98,-61,8),end(10,107,-66,.073f)},.61f,11,38,outward,.893f);
            lock({Q{s*61,23,22,3},Q{s*78,26,12,9},Q{s*82,29,-10,10.21f},
                Q{s*81,35,-38,13.2f},Q{s*70,51,-58,11.41f},Q{s*55,74,-69,8.63f},
                end(29,93,-73,6),end(3,105,-71,.085f)},.642f,11,43,outward,.994f);
            lock({Q{s*62,14,9,1},Q{s*77,23,-7,5.33f},Q{s*82,23,-27,8},
                Q{s*80,28,-43,5.6f},Q{s*63,49,-66,4.3f},end(41,79,-76,.073f)},.59f,8,33,outward,1.17f);
            // The helix sits in front of these layers.
            lock({Q{s*49,-2,-26,.1f},Q{s*73,1,-34,12},Q{s*75,15,-52,15},
                  Q{s*67,29,-69,14},Q{s*54,49,-84,12.6f},
                  end(35,72,-88,9),end(9,96,-76,.083f)},.611f,10,39,behind,.92f);
            lock({Q{s*47,-12,-21,.05f},Q{s*64,-17,-43,8.14f},Q{s*69,-6,-58,14},
                  Q{s*63,11,-76,13.31f},Q{s*48,33,-93,13.47f},
                  Q{s*38,56,-92,11.77f},end(26,73,-85,6),end(6,95,-77,.097f)},.63f,10,42,behind,1.08f);
            lock({Q{s*34,-23,-25,.074f},Q{s*52,-32,-49,7.81f},Q{s*58,-24,-68,12.15f},
                  Q{s*55,-3,-86,12.2f},Q{s*48,17,-94,10.42f},
                  Q{s*39,41,-99,9},end(29,69,-90,5),end(10,89,-71,.17f)},.682f,10,41,behind,.921f);
            lock({Q{s*24,-37,-29,.16f},Q{s*39,-42,-63,9.63f},Q{s*47,-22,-83,12.54f},
                  Q{s*41,8,-99,11.1f},Q{s*36,34,-102,10.15f},
                  end(21,64,-97,8),end(7,91,-82,.093f)},.671f,11,39,-Z,.837f);
            lock({Q{s*66,45,28,1},Q{s*76,49,14,9.56f},Q{s*76,63,-7,12.83f},
                  Q{s*68,81,-31,11.19f},Q{s*55,92,-39,10},
                  end(40,103,-51,6),end(13,109,-62,.213f)},.694f,9,36,unit(s*X+Y),.91f);
        }
    }
    void upsweep(){
        g.patch(174,54,[&](float u,float t){
            float a=(u-.5f)*tau;
            V p=comb(a,t,-.18f);
            V d=g.f.normal(unit(comb(a,t+.004f)-comb(a,t-.004f)));
            Vertex q(p,pigment(.717f),Q{u*12,t,d.x,d.y});q.c.w=d.z;
            return q;
        },true);
        Dice style{28925};
        for(int i=0;i<30;i++){
            float a=(i/30.f-.5f)*tau+style.sym()*.028f;
            if(fabsf(a)>1.081f&&fabsf(a)<2.55f)continue;
            float wave=style.sym()*.077f;
            float puff=style.range(1.09f,5.34f);
            float spread=style.range(.841f,1.187f);
            float tint=style.range(.724f,1.17f);
            vector<Q> path;
            for(int j=0;j<=11;j++){
                float t=j/11.f;
                float bend=a+wave*sinf(pi*t);
                float ease=ss(.0f,.31f,t)*ss(1.f,.481f,t);
                V p=comb(bend,t,ease*puff-2.37f*(1-ease));
                float size=std::min(18.92f,len(comb(bend+.086f,t)-comb(bend-.086f,t))*.798f);
                path.push_back(four(p,(.83f+size*spread)*(.19f+.81f*ss(.0f,.241f,t))));
            }
            lock(path,.649f,8,33,axis(path[5].xyz),tint);
        }
        // Pick a few sections clear of their neighbours so the hollows
        // converge in perspective rather than reading as a solid cap.
        for(float a:{-2.76f,-2.34f,-2.101f,-1.923f,-1.713f,-1.522f,-1.273f,-1.074f,-.71f,
                     -.413f,-.27f,.1f,.6f,.973f,1.321f,1.49f,1.806f,2.05f,2.34f,2.63f}){
            if(fabsf(a)>1.17f&&fabsf(a)<2.61f)continue;
            float k=style.range(.61f,1.31f);
            float delta=style.range(-.128f,.131f);
            float amp=style.range(6.28f,12.26f);
            vector<Q> path;
            for(int j=0;j<=10;j++){
                float t=j/10.f;
                float lift=ss(.029f,.343f,t)*ss(.99f,.61f,t);
                V p=comb(a+delta*sinf(t*4.67f),t,amp*lift-2.3f*(1-lift));
                path.push_back(four(p,.04f+5.34f*k*root(lift)));
            }
            lock(path,.68f,6,31,axis(path[5].xyz),style.range(.78f,1.34f));
        }
    }
    void chignon(){
        // A tilted ring of overlapping rolls. The axis points through
        // the elastic, not vertically through the top of the head.
        V n=tieAxis(),side=unit(cross(n,X)),right=unit(cross(side,n));
        V center=V{-26.67f,129.22f,-85.14f}+top;
        auto radial=[&](float a){return cosf(a)*right+sinf(a)*side;};
        auto coil=[&](float a,float b){
            float section=1+.123f*cosf(3*a+.53f)+.069f*sinf(5*a-.617f);
            float r=(29.23f+17.71f*cosf(b))*section;
            float height=22.68f*sinf(b)+1.79f*sinf(a*2.f)+1.32f*cosf(a*5);
            return center+radial(a)*r+n*height;
        };
        auto tie=center-n*22.f;
        g.oval(tie,{30,31,29},pigment(.548f),32,21);
        g.patch(112,48,[&](float u,float t){
            float a=u*tau,b=t*tau;
            V d=g.f.normal(unit(coil(a,b+.004f)-coil(a,b-.004f)));
            Vertex v(coil(a,b),pigment(.71f),Q{u*9.2f,t,d.x,d.y});v.c.w=d.z;
            return v;
        },true);
        Dice style{242052};
        for(int i=0;i<15;i++){
            float base=tau*i/15.f+style.sym()*.084f;
            float turn=style.range(.376f,.983f);
            float load=style.range(.873f,1.21f);
            float reach=style.range(2.19f,7.38f);
            float end=style.range(2.53f,3.14f);
            vector<Q> wrap;
            for(int j=0;j<=13;j++){
                float t=j/13.f;
                float a=base+turn*(t-.5f);
                float b=mix(-1.73f,end,t);
                float edge=ss(0,.31f,t)*ss(1,.573f,t);
                V p=coil(a,b)+reach*edge*(cosf(b)*radial(a)+sinf(b)*n);
                float w=.29f+(6.83f+6.95f*ss(.21f,.74f,cosf(b)))*load*ss(0,.224f,t)*ss(1,.612f,t);
                wrap.push_back(four(p,w));
            }
            lock(wrap,.561f,10,35,unit(radial(base)+.62f*n),style.range(.76f,1.18f));
        }
        for(int i=0;i<6;i++){
            float start=i*1.041f;
            vector<Q> band;
            for(int j=0;j<=9;j++){
                float t=j/9.f;
                float a=start+1.74f*t,b=-1.19f+.31f*t+.26f*sinf(start);
                band.push_back(four(coil(a,b),.12f+5.31f*root(sinf(pi*t))));
            }
            lock(band,.67f,5,22,radial(start+.87f));
        }
        // Loose loops travel around the outside of the roll before
        // curving back in. A short tail escapes on the left.
        for(int i=0;i<23;i++){
            float a=style.range(0,tau),lift=style.range(8.2f,17.69f);
            float turn=style.range(.22f,.96f);
            V d=radial(a);
            V p=coil(a-.46f,-1.341f);
            V q=coil(a,.183f)+d*lift;
            V r=coil(a+turn,1.47f)+n*lift*.634f;
            V toe=coil(a+turn+.16f,2.83f)+ends*.17f;
            float w=style.range(.129f,.57f);
            g.curve({four(p,w),four(mix(p,q,.68f)+d*5.74f,w),
                    four(q,w*.863f),four(r,w*.61f),four(toe,.019f)},pigment(style.range(.84f,1.61f)),28,4,d);
        }
        V fly=top+ends*.28f;
        // A couple of short irregular turns where the last loop of
        // the knot misses the elastic.
        lock({four(tie,3),four(V{-53,109,-68}+fly,5.36f),
              four(V{-76,94,-84}+fly,4.2f),four(V{-84,91,-91}+fly,2.16f),
              four(V{-85,96,-99}+fly,.042f)},.65f,7,34,unit(Y-Z),.839f);
        lock({four(tie,1),four(V{-59,112,-72}+fly,2.07f),
              four(V{-78,101,-91}+fly,2.774f),four(V{-87,98,-102}+fly,1.27f),
              four(V{-89,107,-103}+fly,.049f)},.56f,6,31,-Z);
        for(int i=0;i<11;i++){
            float k=style.sym();
            g.curve({four(tie,.421f),four(V{-64,104+k*9,-71}+fly,.41f),
                 four(V{-86+6*k,88+k*15,-93}+fly,.336f),
                 four(V{-89+9*k,83+k*22,-99}+fly,.027f)},pigment(style.range(.67f,1.32f)),27,4);
        }
        lock({four(tie,4),four(tie-X*26-Z*7,6),four(tie-X*42-Z*13-Y*10,6),
              four(V{-63,103,-104}+fly,3.36f),four(V{-74,109,-116}+fly,.039f)},.57f,9,32,-Z);
        // Three small loops skim the outside of the twist. Their roots
        // go under the tie, holding even at the limits of the head turn.
        for(int i=0;i<3;i++){
            float spin=2.31f*i+.49f;
            V axis=radial(spin);
            V peak=center+axis*(48.82f+2.83f*i);
            lock({four(tie,2.84f),four(peak-n*15-radial(spin+1.57f)*17,6.31f),
                  four(peak+axis*6.37f,7.15f),four(peak+n*21.7f-axis*3.71f,6.427f),
                  four(center+axis*31+n*34,3.82f),four(center+n*12,.06f)},.59f,8,36,axis,1.098f);
        }
    }
    void fringe(){
        // June's off-centre part rises clear of the crown. Preserve the
        // triangular opening above the eyebrow between the heavy sweep
        // and the narrow lock which falls back across it.
        V follow=ends*V{.28f,.21f,.31f};
        V near=unit(Z-X),far=unit(Z+X);
        lock({Q{23,84,44,8},Q{-3,90,51,23},Q{-39,74,57,23},
              Q{-63,44,44,17},Q{-72,13,25,10},Q{-71,-8,20,.18f}},.71f,14,38,Z,.84f);
        lock({Q{28,89,46,4},Q{-1,99,67,15},Q{-30,78,75,21},
              Q{-47,51,71,17},Q{-65,26,44,10},Q{-70,4,28,.08f}},.636f,22,46,Z,1.073f);
        lock({Q{26,95,49,4},Q{10,95,68,14},Q{-9,75,82,16.27f},
              Q{-26,51,81,11.63f},Q{-44,34,70,6.77f},Q{-62,24,50,2.16f},
              four(V{-70,7,27}+follow,.029f)},.593f,23,45,Z,1.13f);
        lock({Q{27,92,52,5},Q{27,88,72,10.14f},Q{15,68,84,11.36f},
              Q{2,48,89,8.21f},Q{-11,34,87,5.24f},four(V{-24,25.03f,84}+follow,.044f)},.615f,18,41,Z,.926f);
        lock({Q{19,99,46,2},Q{-9,96,72,9},Q{-35,73,76,11},
              Q{-53,47,64,8},Q{-65,25,49,4.31f},Q{-73,12,23,.17f}},.57f,13,38,Z,.927f);
        // A short, broken highlight rises across the part and separates
        // from the heavier section underneath it.
        lock({Q{24,91,49,1.6f},Q{14,101,69,5.33f},Q{-2,91,83,5.12f},
              Q{-17,71,88,3.78f},Q{-39,50,81,2.41f},four(V{-55,38,70}+follow,.049f)},.66f,9,36,Z,1.141f);
        lock({Q{21,93,52,2.34f},Q{11,91,77,5.44f},Q{-3,67,90,4.28f},
              Q{-20,48,91,3.17f},four(V{-39,34,78}+follow,.097f)},.6f,7,35,Z,.918f);
        // The outer edge of the sweep rejoins the temple just above the ear.
        lock({Q{3,96,45,3},Q{-31,89,60,15},Q{-56,66,55,17},
              Q{-71,37,39,13},Q{-76,16,19,9},Q{-74,-9,16,.17f}},.69f,14,38,near,1.08f);
        lock({Q{-35,82,52,4},Q{-57,57,62,9},Q{-69,36,47,9.41f},
              Q{-75,10,28,6},Q{-74,-13,17,.18f}},.59f,13,35,near,.87f);
        lock({Q{-13,74,75,2},Q{-31,50,83,7.4f},Q{-45,41,73,5.72f},
              Q{-60,30,58,2.43f},four(V{-70,19,39}+follow,.082f)},.41f,10,35,Z,1.07f);
        // Smaller counter-sweep. The first curve is under the parting.
        lock({Q{25,77,45,9},Q{44,80,57,19},Q{64,55,45,21},Q{75,24,31,14},
              Q{76,2,24,7},Q{72,-15,21,.093f}},.711f,15,38,far,.887f);
        lock({Q{23,93,51,5},Q{45,84,58,15},Q{65,58,44,17},Q{75,26,33,11},
              Q{75,7,31,5},Q{71,-19,26,.027f}},.65f,18,36,far,1.11f);
        lock({Q{29,91,58,4},Q{41,79,70,10.1f},Q{53,56,68,10.33f},
              Q{63,30,56,6.5f},Q{71,10,40,2.5f},four(V{74,-4,28}+follow,.042f)},.68f,14,39,far);
        lock({Q{28,92,58,3},Q{39,78,74,5.3f},Q{46,56,75,4.36f},
              Q{57,37,63,2.91f},four(V{67,19,54}+follow,.031f)},.51f,9,31,Z,.83f);
        // The taper happens below the lobe. Let the two tips occupy
        // different depths so both silhouettes read on a three-quarter.
        for(float s:{-1.f,1.f}){
            float back=s<0?-.67f:10.47f;
            V normal=unit(s*X+.53f*Z);
            V shift=ends*V{.84f,.88f,.89f};
            V tip=s<0?V{-61.45f,-77.29f,17.74f}:V{59.74f,-73.17f,38.93f};
            V bend={s*(s<0?62.71f:61.41f),-49.27f,18.82f+1.33f*back};
            lock({Q{s*60,48,47,4},Q{s*69,25,34,10.23f},Q{s*73,4,20+back*.55f,8.91f},
                  Q{s*71.68f,-16,16+back,5.93f},Q{s*67.1f,-35,17+back,3.74f},
                  four(bend+shift*.61f,2.59f),
                  four(mix(bend,tip,.55f)+V{-s*1.84f,0,1.24f}+shift*.854f,1.097f),four(tip+shift,.033f)},.62f,16,45,normal,.842f);
            lock({Q{s*68,42,43,3},Q{s*74,14,24+back*.46f,6.62f},
                  Q{s*74,-11,12+back*.69f,4.21f},Q{s*70,-32,14+back*.746f,3.05f},
                  four(bend+V{s*1.84f,-2,-2.61f}+shift*.72f,1.629f),
                  four(mix(bend,tip,.64f)+V{.614f*s,0,-2.34f}+shift*.883f,.76f),four(tip+V{s*.68f,1,-3.12f}+shift,.039f)},.61f,11,39,normal,1.186f);
            lock({Q{s*59,44,59,1.32f},Q{s*68,19,39,4.76f},
                  Q{s*70,-3,24+back*.63f,3.73f},Q{s*69,-23,21+back*.83f,2.51f},
                  four(bend+V{-s*1,3,3.46f}+shift*.54f,1.16f),
                  four(tip+V{-s*3.36f,3.86f,2.43f}+shift,.039f)},.564f,9,41,normal,.951f);
        }
    }
    void wisps(){
        V drift=ends*.32f;
        lock({Q{29,93,57,2},Q{28,81,78,5.93f},Q{15,59,94,6.13f},
              Q{2,43,93,6.96f},Q{-11,33,90,3.39f},four(V{-22,26,87}+drift,.032f)},.437f,9,32,Z,1.34f);
        lock({Q{21,93,63,1.23f},Q{10,77,86,7.79f},Q{-6,55,89,6.78f},
              Q{-23,40,85,4.73f},four(V{-42,30,75}+drift,.046f)},.469f,9,31,Z,.89f);
        lock({Q{29,82,69,1.3f},Q{45,73,76,3.7f},Q{59,45,65,2.36f},
              four(V{66,26,59}+drift,.046f)},.584f,7,25,Z,.962f);
        Dice loose{8141};
        for(int j=0;j<18;j++){
            float q=loose.sym(),x=loose.sym();
            float w=loose.range(.071f,.218f);
            g.curve({Q{14+10*x,91+q*4,64,w*.3f},Q{11+9*x,73+q*7,87,w},
                     Q{-7+x*11,51+q*4,91+q*3,w*.79f},
                     four(V{-31+10*x,29+5*q,82+q*3}+drift,.024f)},pigment(loose.range(.85f,1.45f)),26,4);
        }
        for(float s:{-1.f,1.f}){
            V normal=unit(s*X+.422f*Z);
            V fly=ends*1.16f;
            float b=s<0?0:13.4f;
            for(int i=0;i<13;i++){
                float dx=loose.range(-3.2f,3.31f),dz=loose.range(-4.1f,5.03f);
                float radius=loose.range(.067f,.277f);
                V tip=V{s*(64+dx),loose.range(-75,-62),20.4f+1.12f*dz+b*1.42f}+fly;
                g.curve({Q{s*70,20,30+b*.53f,radius*.5f},Q{s*(75+dx),-4,18+b+dz,radius},
                     Q{s*(70+dx),-26,16.4f+b+dz,radius*.82f},
                     four(V{s*(61+dx),-51,22+b+dz}+fly*.58f,radius*.51f),
                     four(tip,.013f)},pigment(loose.range(.75f,1.394f)),29,4,normal);
            }
            // Two fine tips leave the comb with different curvatures.
            // Offset the acceleration slightly on the longer one.
            lock({Q{s*68,18,22,2.18f},Q{s*69,3,16,3.29f},
                Q{s*69,-21,20+b,2.16f},Q{s*64,-37,22+b,1.78f},
                four(V{s*58,-54,26+b}+fly*.62f,1.128f),
                four(V{s*59,-69,24+b}+fly*.88f,.613f),
                four(V{s*62,-76,22+b}+fly,.036f)},.53f,5,33,normal,.76f);
            lock({Q{s*47,-19,-30,1.7f},Q{s*55,-35,-24,2.12f},
                Q{s*56,-50,-32,1.39f},
                four(V{s*61,-67,-39}+fly*.61f,.708f),
                four(V{s*58,-82,-36}+fly*.92f,.06f)},.592f,6,31,normal,.793f);
            // Fine arcs straying from the nape, clear of the cheek.
            for(int i=0;i<17;i++){
                float z=loose.range(-37,-23),r=loose.range(.064f,.257f);
                float k=loose.range(0,1);
                V from={s*(51.4f+6.3f*k),-27,z};
                V a={s*(50.4f+7*k),-49,z-5};
                V c=V{s*(54.6f+7*k),-67,z-13.7f*k}+fly*.562f;
                V toe=V{s*(49+4*k),-76-14*k,z-1}+fly;
                g.curve({four(from,r*.7f),four(a,r),four(c,r*.56f),four(toe,.024f)},
                        pigment(loose.range(.64f,1.29f)),26,4,normal);
            }
        }
    }
    // Short hairs under the partings follow the occipital curve,
    // then leave it almost tangent to the neck. Fade their tips into
    // the skin at different heights. A separate seed keeps the comb
    // unchanged even when the number of fine hairs changes.
    void gather(){
        // The side of the updo is a stack of overlapping scallops
        // behind the lobe, with the lowest sweep folded into the nape.
        for(float s:{-1.f,1.f}){
            V out=unit(X*s-Z*.6f);
            V back=unit(X*s*.62f-Z);
            auto finish=[&](V p,float r){return four(p+top*.82f,r);};
            lock({Q{s*46,-23,-11,.671f},Q{s*59,-33,-26,6.8f},Q{s*61,-37,-41,9.76f},
                  Q{s*56,-35,-62,12.38f},Q{s*47,-19,-85,11.77f},Q{s*34,1,-98,11.38f},
                  Q{s*18,41,-101,9.41f},finish(V{s*3,84,-79},.18f)},.676f,11,38,out,.89f);
            lock({Q{s*53,-4,-19,1.36f},Q{s*66,-19,-33,9.34f},Q{s*69,-23,-50,13.84f},
                  Q{s*65,-18,-73,14.87f},Q{s*53,5,-89,12.6f},Q{s*38,32,-97,9.72f},
                  finish(V{s*16,83,-94},.06f)},.611f,12,42,out,1.04f);
            lock({Q{s*39,-26,-30,.28f},Q{s*48,-41,-46,6.23f},Q{s*47,-40,-61,9.61f},
                  Q{s*39,-34,-79,11.17f},Q{s*31,-17,-94,12.33f},
                  Q{s*14,14,-99,7.77f},Q{0,62,-91,.18f}},.71f,9,36,back,.83f);
            lock({Q{s*68,18,-11,2},Q{s*76,8,-44,8.3f},Q{s*74,14,-67,11.86f},
                  Q{s*62,31,-89,13.08f},Q{s*46,58,-97,10.67f},
                  finish(V{s*18,94,-71},.12f)},.63f,9,42,out,.76f);
            for(int i=0;i<4;i++){
                float k=i*16.72f;
                lock({Q{s*66,-24+k,-25,.06f},Q{s*75,-17+k,-51,4.89f},
                    Q{s*(69-i*2),-6+k,-73,5.61f},Q{s*(55-i*2),13+k,-94,4.96f},
                    finish(V{s*32,51+k*.59f,-98},2.14f),
                    finish(V{s*7,98,-81},.021f)},.437f,6,28,out,1.13f-.084f*i);
            }
        }
    }
    // Tuck the braid directly behind the pinna, where the short hairs
    // are lifted away from the neck. The outside locks join the comb
    // at the spiral above the ear, leaving a crescent of dark roots.
    void foldBack(){
        for(float s:{-1.f,1.f}){
            V normal=unit(X*s-Z*.436f);
            lock({Q{s*51,-9,-7,1.32f},Q{s*63,-24,-15,10.78f},
                  Q{s*63,-37,-25,12.23f},Q{s*56,-44,-40,13.26f},
                  Q{s*46,-43,-58,12.31f},Q{s*33,-27,-84,11.19f},
                  Q{s*21,5,-96,8.98f},Q{s*19,43,-91,1.39f}},
                  .736f,12,43,normal,.74f);
            lock({Q{s*55,-23,-5,1.83f},Q{s*62,-37,-20,7.93f},
                  Q{s*56,-46,-39,7.31f},Q{s*43,-49,-54,6.72f},
                  Q{s*29,-41,-75,6.11f},Q{s*15,-22,-93,5.78f},Q{0,8,-94,.062f}},
                  .616f,9,31,normal,.94f);
            for(int i=0;i<4;i++){
                float t=i*17.63f,side=s<0?0:5.11f;
                V foot={s*71,-14+t,-19};
                V lip={s*(77.14f+.7f*i),-15+t,-42};
                V roll={s*(73.88f-.92f*i),-10+t,-65};
                V behind={s*(63.23f-1.13f*i),5+t,-87};
                V cap={s*(50.2f-2.89f*i),30+t*.93f,-99};
                V tie=V{s*24,76+side,-92}+top*.56f;
                lock({four(foot,1.28f),four(lip,5.46f),four(roll,6.93f),
                     four(behind,5.36f),four(cap,3.87f),four(tie,2.17f),
                     four(tie-X*s*25+Y*12,.11f)},.64f,7,39,normal,.86f+.124f*i);
                lock({four(foot+Y*4,.071f),four(lip+normal*4+Y*4,1.92f),
                     four(roll+normal*3+Y*5,2.66f),four(behind+normal*4+Y*4,1.53f),
                     four(cap+Y*4,.083f)},.48f,4,29,normal,1.23f);
            }
        }
        // The last few inches of the tie hang loose. In three-quarter
        // view they curl back towards the nape, clear of the cheek.
        V loose=top*.777f+ends*.63f;
        V root=V{-56,107,-76}+top*.92f;
        auto fly=[&](V p,float r,float t){
            float bias=.44f+.56f*ss(96,59,p.y);
            p.z+=23.4f*bias;
            p.x+=4.98f*bias;
            return four(p+t*ends*1.21f+loose,.698f*r);
        };
        lock({four(root,1.36f),fly(V{-77,81,-69},3.43f,0),
            fly(V{-89,58,-61},2.66f,.25f),fly(V{-87,35,-55},2.14f,.47f),
            fly(V{-96,19,-52},1.17f,.67f),fly(V{-109,4,-49},.776f,.84f),
            fly(V{-114,-16,-49},.42f,.93f),fly(V{-109,-32,-54},.021f,1)},.57f,6,45,-X,.72f);
        lock({four(root,1.74f),fly(V{-85,84,-81},3.37f,0),
            fly(V{-94,60,-75},2.06f,.44f),fly(V{-96,43,-77},1.52f,.7f),
            fly(V{-109,28,-79},1.19f,.86f),fly(V{-121,18,-77},.034f,1)},.71f,6,36,-X,.79f);
        lock({four(root,1.63f),fly(V{-77,78,-81},2.83f,.1f),
            fly(V{-93,67,-76},2.21f,.43f),fly(V{-108,63,-82},1.97f,.61f),
            fly(V{-127,72,-79},.047f,.96f)},.609f,5,32,-X,1.24f);
        lock({four(root,2.33f),fly(V{-81,92,-74},3.73f,.1f),
            fly(V{-93,72,-79},2.33f,.43f),fly(V{-89,54,-72},1.61f,.61f),
            fly(V{-97,33,-71},1.11f,.81f),fly(V{-109,31,-62},.021f,.97f)},.479f,6,29,-X,1.06f);
    }
    void templePart(){
        V drift=ends*.193f;
        lock({Q{18,84,61,3.1f},Q{3,78,87,9.32f},Q{-10,59,91,10.47f},
              Q{-23,41,88,9.42f},Q{-39,32.1f,79,5.72f},
              four(V{-56,24,61}+drift,.063f)},.634f,14,44,Z,1.13f);
        lock({Q{28,90,55,1.78f},Q{21,89,78,4.89f},Q{11,72,91,6.92f},
              Q{-3,52,94,7.06f},Q{-17,41,88,4.87f},
              four(V{-41,33,77}+drift,.062f)},.593f,12,43,Z,1.11f);
        lock({Q{26,89,51,1.71f},Q{27,86,82,4.47f},Q{14,61,94,4.11f},
              Q{1,45,95,4.61f},Q{-9,36,91,3.29f},
              four(V{-22,26,88}+drift,.061f)},.611f,9,39,Z,1.47f);
        lock({Q{16,96,54,2.81f},Q{-15,88,80,8.74f},Q{-34,69,84,8.67f},
              Q{-58,39,70,6.48f},Q{-73,21,43,2.99f},
              four(V{-77,5,24}+drift,.107f)},.542f,13,42,unit(-X+Z),1.17f);
        lock({Q{8,92,56,2.21f},Q{-17,86,81,4.17f},Q{-36,66,82,6.21f},
              Q{-53,44,72,4.77f},Q{-73,25,49,3.81f},
              four(V{-80,15,31}+drift,.084f)},.52f,11,42,Z,.72f);
        lock({Q{24,80,65,2.41f},Q{42,80,78,9.36f},Q{57,55,71,9.46f},
              Q{69,30,57,5.73f},Q{73,8,31,2.84f},
              four(V{71,-17,27}+drift,.049f)},.753f,11,39,unit(X+Z),1.12f);
    }
    void looseTurns(){
        // A few curved sections leave the comb at the temple and fold
        // back over their neighbours. Lag increases towards the tips.
        V l=unit(-X+Z*.41f);
        lock({Q{-6,92,49,1.5f},Q{-40,83,58,6.17f},Q{-62,65,55,8.45f},
              Q{-74,38,39,6.26f},Q{-76,11,25,4.14f},Q{-72,-9,18,.09f}},
              .62f,10,41,l,1.08f);
        lock({Q{-20,63,79,.45f},Q{-46,44,75,2.26f},Q{-66,32,58,2.13f},
              Q{-76,18,42,1.63f},Q{-79,3,26,1.21f},
              four(V{-76,-12,18}+ends*.08f,.015f)},.67f,6,39,l,1.21f);
        lock({Q{-50,54,60,1},Q{-67,29,51,4.14f},Q{-73,8,32,4.71f},
              Q{-73,-12,21,3.52f},Q{-71,-33,20,2.58f},
              four(V{-65,-52,21}+ends*.54f,1.43f),
              four(V{-66,-67,21}+ends*.88f,.737f),
              four(V{-69,-75,18}+ends*1.06f,.029f)},.51f,8,42,l,.801f);
        // A narrow broken S behind each ear. The extra split at the
        // end stays clear of the neck as the head changes direction.
        Dice stray{493821};
        for(float s:{-1.f,1.f}){
            V behind=unit(s*X-Z*.51f);
            lock({Q{s*47,5,-26,.28f},Q{s*53,-23,-25,3.2f},
                Q{s*52,-43,-22,1.54f},four(V{s*59,-58,-33}+ends*.38f,.89f),
                four(V{s*61,-72,-40}+ends*.73f,.48f),
                four(V{s*56,-85,-34}+ends*.986f,.032f)},.49f,6,34,behind,.85f);
            for(int i=0;i<17;i++){
                float a=stray.sym(),k=stray.sym(),w=stray.range(.079f,.227f);
                V middle=V{s*(61+k*6),-65+7*a,-39-a*7}+ends*.52f;
                V toe=V{s*(54+6*k),-88-5*a,-31+7*k}+ends*.95f;
                g.curve({Q{s*61,-20,-22,w*.45f},Q{s*(48+4*k),-47,-23+6*a,w},
                    four(middle,w*.72f),four(mix(middle,toe,.6f)-Z*(3+k*6),w*.45f),
                    four(toe,.014f)},pigment(stray.range(.83f,1.34f)),29,4,behind);
            }
        }
        // Loose ends at the base of the tie loop back toward the
        // crown. Occasional flyaways catch the cool rim light.
        for(int i=0;i<19;i++){
            float t=stray.sym(),y=stray.sym();
            float width=stray.range(.091f,.261f);
            V a=V{-54+7*t,96+13*y,-62}+top*.84f;
            V b=V{-97+9*t,91+13*y,-83-8*t}+top+ends*.41f;
            V c=V{-104+14*t,65+12*y,-83+16*t}+top+ends*.83f;
            V d=V{-101+16*t,45+32*y,-85+12*t}+top+ends*1.03f;
            g.curve({four(a,.13f),four(mix(a,b,.46f)-Y*11,width),four(b,width*.789f),
                four(c,width*.47f),four(d,.018f)},pigment(stray.range(.71f,1.36f)),31,4,Y);
        }
    }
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
            float b=asinf(std::clamp((y-6)/109.41f,-.99f,.99f));
            float shingle=ss(-.13f,-.76f,cosf(a))*ss(47,-48,y);
            V p={84.6f*cosf(b)*sinf(angle)*(1-.043f*shingle),y,-9+99.13f*cosf(b)*cosf(angle)+16.91f*shingle};
            float u=ss(line(angle)+.3f,line(angle)+25,y);
            float yy=std::clamp(y,-87.f,101.f);
            float x=h.width(yy)*sinf(angle);
            V root={x,yy,h.contour(x,yy,cosf(angle))};
            return mix(root,p,u)+axis(p)*lift;
        };
        for(int row=0;row<3;row++){
            int count=row==0?38:row==1?36:27;
            for(int i=0;i<count;i++){
                float a=mix(1.44f,tau-1.44f,(i+rng())/count);
                float b=remainderf(a,tau);
                float hairline=line(b);
                float low=std::max(-63.f,hairline)+rng.range(-.94f,5.6f);
                float high=110.4f;
                float bottom=row==0?low:row==1?mix(low,high,rng.range(.165f,.36f)):
                             mix(low,high,rng.range(.44f,.68f));
                float top=row==0?mix(low,high,rng.range(.56f,.675f)):
                             row==1?mix(low,high,rng.range(.77f,.94f)):high+rng.range(-4,4);
                float side=ss(1.414f,1.976f,fabsf(b));
                float start=a+(-.156f-.346f*sinf(a)+.043f*sinf(5*a))*(.53f+.47f*side);
                float size=rng.range(5.76f,9.93f)+row;
                float height=rng.range(.92f,3.37f)+1.54f*row;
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
                    float temple=ss(1.84f,1.15f,fabsf(remainderf(angle,tau)))*ss(68,9,y);
                    radius*=1-.47f*temple;
                    rise-=3.96f*temple;
                    V p=scalp(angle,y,rise);
                    keys.push_back(four(p,radius));
                }
                lock(keys,.491f,4,23,axis(keys[4].xyz),row==2?1.03f:.83f);
            }
        }
        for(int i=0;i<9;i++){
            float x=i/8.f,z=44-91*x;
            float y=108-18*sq((x-.48f)*2)+rng.range(-3,4),k=rng.range(12,17);
            float shift=rng.range(-13,12);
            lock({Q{49,y-37,z,2},Q{32+shift,y-9,z+5,k},Q{7+shift,y+5,z-5,k+2},
                  Q{-27,y,z-14,k},Q{-53,y-21,z-19,12},Q{-61,y-47,z-24,.06f}},
                  .69f,8,28,Y);
        }
        forelock();
        quiff();
        taper();rolledBrow();
    }
    void forelock(){
        // Two heavier waves lift from the part and roll over the crown.
        // The crest leans across the forehead, towards Felix's left.
        V lift=top*.68f+ends*.13f;
        V front=unit(Y+Z*.81f),left=unit(Z-X),right=unit(Z+X);
        lock({Q{-34,68,57,5},Q{-39,81,74,13.76f},Q{-34,101,71,17},
              Q{-18,115,51,20},Q{10,118,31,20},Q{37,111,13,18},
              Q{61,91,-1,12},Q{72,74,-26,.152f}},.78f,16,44,front,.99f);
        lock({Q{-19,64,54,6},Q{-23,77,76,14.24f},Q{-21,100,74,17.46f},
              Q{-4,115,64,20.36f},Q{21,121,40,21.64f},Q{49,110,18,14},
              Q{72,88,-3,8},Q{78,77,-22,.072f}},.77f,21,45,front,1.159f);
        lock({Q{-8,67,57,8},Q{-8,74,76,16},Q{-1,95,73,16.88f},
              Q{14,112,65,18.16f},Q{37,115,50,21},Q{65,105,17,14},
              Q{77,85,-8,8},Q{81,74,-29,.07f}},.768f,20,44,front,.91f);
        lock({Q{-35,68,61,3},Q{-47,84,69,10},Q{-47,102,51,12},
              Q{-34,115,32,10},Q{-7,124,19,9},four(V{24,124,0}+lift,.091f)},.814f,12,34,front,1.07f);
        lock({Q{-22,68,68,3},Q{-35,84,79,7},Q{-29,107,72,8.21f},
              Q{-18,119,59,6.78f},Q{5,127,38,4.41f},four(V{24,129,28}+lift,.076f)},.613f,10,36,front,1.12f);
        // Counter-sweep to the shorter temple.
        lock({Q{-35,67,57,5},Q{-52,78,58,16},Q{-69,76,46,16.77f},
              Q{-80,62,28,14},Q{-83,46,11,11},Q{-82,31,-6,.08f}},.81f,15,34,left,1.18f);
        lock({Q{-37,68,59,2},Q{-56,77,61,9},Q{-73,70,52,12.6f},
              Q{-81,51,35,9.87f},Q{-85,42,22,5.17f},four(V{-93,43,5}+lift,.046f)},.661f,15,36,left,.861f);
        lock({Q{-45,60,45,3},Q{-59,68,53,11},Q{-73,54,43,13},Q{-76,37,26,8},
              Q{-81,29,17,.094f}},.676f,12,31,left,.84f);
        lock({Q{-39,69,58,1.39f},Q{-56,74,68,4.24f},Q{-73,62,53,5.37f},
              Q{-77,47,44,2.73f},four(V{-87,38,23}+lift,.08f)},.63f,10,31,left,1.17f);
        lock({Q{-41,71,54,2.17f},Q{-52,88,60,6.73f},Q{-73,91,51,5.93f},
              Q{-87,83,31,2.8f},four(V{-94,68,21}+lift,.068f)},.619f,8,29,unit(Y-X),1.26f);
        // An overhanging hook, then the much finer point which misses it.
        V bent=top*.57f+ends*.59f;
        lock({Q{11,67,57,6},Q{20,82,76,15},Q{44,94,64,19},
              Q{64,83,43,20},Q{73,71,31,14},Q{83,62,10,.12f}},.784f,16,39,right,.91f);
        lock({Q{26,76,61,3},Q{43,91,67,14},Q{62,89,54,15},Q{75,74,47,12.6f},
              Q{84,64,39,8.2f},Q{93,61,24,3.26f},four(V{95,65,14}+bent,.062f)},.68f,13,37,right,1.09f);
    }
    void quiff(){
        V up=top*.81f;
        V crest=unit(Y+Z);
        // Broad arcs catch light from the window as the head dips.
        lock({Q{-5,83,67,8},Q{11,105,73,11.7f},Q{35,114,62,15},Q{56,105,51,12},
             Q{71,104,31,8},four(V{77,111,13}+up,.122f)},.78f,14,43,crest,1.14f);
        lock({Q{11,77,68,3},Q{27,101,71,13.8f},Q{50,110,62,17.54f},
              Q{71,99,43,16},Q{73,92,19,8},Q{87,83,1,.066f}},.67f,13,41,crest,.763f);
        lock({Q{6,88,78,4},Q{23,104,78,6},Q{44,111,69,8},
             Q{65,108,44,7},Q{81,104,29,4.41f},four(V{91,111,10}+up,.06f)},.69f,12,35,Y,1.218f);
        lock({Q{-14,74,62,2},Q{-20,94,83,6.84f},Q{-4,115,82,8.43f},
              Q{18,125,57,7},Q{39,122,39,6.61f},four(V{58,120,20}+up,.09f)},.626f,12,38,crest);
        lock({Q{-56,85,30,4},Q{-34,109,28,10},Q{-12,121,21,11},
              Q{17,128,2,6},four(V{33,139,-19}+up,.11f)},.74f,11,35,Y,1.038f);
        lock({Q{-43,102,21,4},Q{-14,122,12,7},Q{7,129,0,7.86f},
              four(V{29,143,-13}+up,.03f)},.63f,7,29,Y,.873f);
        lock({Q{18,112,14,4},Q{42,120,-2,10},Q{66,113,-15,9},
             Q{77,108,-26,6},four(V{88,115,-36}+up,.061f)},.73f,9,35,Y,1.123f);
        lock({Q{-12,109,12,4},Q{16,120,-24,13},Q{31,114,-46,12},
              Q{48,102,-63,7},four(V{63,98,-86}+up,.083f)},.629f,11,37,Y);
        for(int i=0;i<19;i++){
            float x=rng.range(-45,43),y=113-8.41f*sq(x/55);
            float z=rng.range(-41,40),d=rng.range(-8,12);
            float r=rng.range(.77f,2.42f);
            lock({Q{x-16,y-27,z,1},Q{x-17,y-5,z+9,r*1.37f},
                  Q{x-2,y+3,z+5,r},Q{x+12,y+4+d,z-2,r*.43f},
                  four(V{x+22,y+6+d,z-7}+up,.05f)},.561f,4,23,Y,.968f);
        }
    }
    void rolledBrow(){
        // The foremost loop breaks the silhouette above his right brow.
        // Near the part the root doubles back under its own wave, leaving
        // a dark space just behind the lifted end.
        V floatUp=top*.772f+ends*.19f;
        V hook=ends*.71f+top*.463f;
        lock({Q{-4,68,63,5.64f},Q{-4,73,82,11.62f},Q{-2,85,91,13.26f},
              Q{12,92,89,12.84f},Q{26,90,81,11.68f},Q{35,83,63,7.74f},
              Q{46,76,44,.072f}},.643f,16,40,Z,.617f);
        lock({Q{3,69,79,3.91f},Q{-2,74,90,6.63f},Q{-1,86,94,7.21f},
              Q{7,93,94,7.74f},Q{18,94,90,7.87f},Q{24,86,82,6.13f},
              Q{16,74,78,.076f}},.573f,12,40,Z,.683f);
        lock({Q{-2,66,76,2.34f},Q{-8,72,92,4.84f},Q{-9,84,102,4.87f},
              Q{-.46f,95,103,4.27f},Q{11,98,102,4.08f},Q{21,94,98,2.84f},
              Q{25,88,95,1.27f},four(V{26,82,86}+floatUp,.041f)},.688f,13,42,Z,1.42f);
        lock({Q{1,71,78,.49f},Q{-7,76,99,1.684f},Q{-6,86,106,1.772f},
              Q{4,97.4f,106,1.72f},Q{14,98,104,1.33f},Q{21,94,102,.76f},
              four(V{24,89,96}+floatUp,.016f)},.761f,6,32,Z,1.74f);
        lock({Q{-2,71,76,1.39f},Q{-13,76,87,4.31f},Q{-19,94,88,6.64f},
              Q{-12,110,79,8.31f},Q{13,121,65,9.29f},Q{31,118,40,6.2f},
              four(V{51,113,23}+floatUp,.073f)},.647f,11,43,unit(Y+Z*.5f),1.26f);
        // A secondary ridge turns to the side rather than joining the
        // large curl. The hook below it finishes forward of the skin.
        lock({Q{15,81,84,1.42f},Q{26,96,87,6.61f},Q{48,106,75,8.52f},
              Q{65,105,55,9.64f},Q{76,98,37,7.69f},Q{83,99,18,4.51f},
              four(V{88,110,9}+floatUp,.038f)},.732f,14,41,unit(Y+Z),1.27f);
        lock({Q{14,69,65,3},Q{28,79,83,7.16f},Q{44,85,79,10.74f},
              Q{56,78,72,10.5f},Q{62,61,67,6.49f},Q{62,51,62,4.16f},
              four(V{58,42.88f,61}+hook,.096f)},.734f,12,39,Z,.942f);
        lock({Q{11,69,71,1},Q{25,78,88,5.83f},Q{41,83,87,6.89f},
              Q{54,78,79,4.68f},Q{62,67,71,3.27f},four(V{64,54,66}+hook,.096f)},.625f,11,37,Z,1.114f);
        lock({Q{9,68,66,1.21f},Q{21,73,87,4.24f},Q{32,72,89,3.64f},
              Q{41,64,85,2.42f},Q{44,57,81,1.71f},four(V{46.73f,47.54f,77.75f}+hook*.89f,.027f)},
              .537f,12,34,Z,1.189f);
        // A temple lock picks up the key before reversing into the side.
        lock({Q{-36,69,58,4},Q{-53,75,64,9.36f},Q{-72,72,55,11.24f},
              Q{-84,56,33,8.88f},Q{-87,45,13,5.21f},four(V{-95,48,2}+floatUp,.05f)},.712f,14,37,unit(Z-X),1.133f);
        lock({Q{-36,67,56,2},Q{-52,81,68,6.36f},Q{-74,84,58,8.44f},
              Q{-89,74,41,5.11f},Q{-95,60,29,2.23f},four(V{-94,53,24}+floatUp,.076f)},.646f,11,37,unit(Z-X),1.284f);
        // Light skims two or three hairs at the edge of the loop before
        // the bulk turns back under it. These are curved fibres, so their
        // rim changes sides when the head or the key moves.
        Dice strays{67032};
        for(int i=0;i<13;i++){
            float a=strays.range(-1.477f,1.743f),z=strays.range(3.34f,5.07f);
            float r=i<3?.47f:strays.range(.124f,.243f);
            V tone=rgb(i%4==1?0x957861:0x664635)*strays.range(.764f,1.18f);
            g.curve({Q{-3,74,78,r*.36f},Q{-10+a,83,84+z,r},Q{-7+a,95,85+z,r},
                     Q{4,99-a,86+z,r},Q{15,98-a,85+z,.97f*r},Q{24-a,94,84+z,r*.83f},
                     four(V{28,86,80}+floatUp,.017f)},Paint(tone,HAIR,.476f),37,5);
        }
        lock({Q{23,81,65,2.84f},Q{41,89,78,9.71f},Q{55,82,78,11.61f},
              Q{61,69,72,9.77f},Q{62,56,67,6.48f},Q{61,48,65,3.57f},
              four(V{57.34f,42.37f,63.44f}+hook,.059f)},.741f,14,38,Z,.91f);
        lock({Q{24,82,73,2.71f},Q{45,92,79,4.67f},Q{58,83,76,6.89f},
              Q{65,66,72,3.69f},Q{64,51,66,1.76f},four(V{59,43,65}+hook,.043f)},.668f,10,33,Z,1.37f);
        lock({Q{16,65,72,2.74f},Q{23,76,91,4.086f},Q{34,78,91,4.04f},
              Q{42,69,86,2.53f},Q{45,55,80,1.19f},four(V{47,51,78}+hook,.042f)},
              .71f,10,31,Z,1.136f);
        lock({Q{16,101,56,4},Q{34,115,77,8.37f},Q{51,117,69,10.11f},
              Q{65,110,49,8.71f},Q{84,106,31,5.56f},Q{93,109,17,2.11f},
              four(V{96,111,8}+floatUp,.094f)},.64f,12,44,unit(Y+Z),1.12f);
        lock({Q{28,91,49,3},Q{46,102,72,12.71f},Q{63,96,61,14.24f},
              Q{73,79,51,11.03f},Q{88,65,43,6.13f},Q{93,66,34,2.46f},
              four(V{94,72,26}+hook,.049f)},.68f,13,41,unit(X+Z),.94f);
        lock({Q{38,82,46,4},Q{52,94,74,8.7f},Q{64,84,69,11.28f},
              Q{78,67,52,9.17f},Q{88,62,44,5.77f},
              four(V{92,66,37}+hook,.056f)},.677f,11,39,unit(X+Z),1.14f);
        // Leave a few fine arcs separate from the mass of the quiff.
        for(int i=0;i<16;i++){
            float s=strays.range(-56,21),y=strays.range(110,123)-.0044f*sq(s),z=strays.range(21,63);
            float r=strays.range(.078f,.311f);
            V tip=V{s+26,y+strays.range(4,21),z-34}+floatUp;
            g.curve({Q{s-7,y-34,z,r*.72f},Q{s-17,y-9,z+11,r},
                Q{s-7,y+7,z+5,r*.83f},Q{s+14,y+9,z-14,r*.58f},four(tip,.037f)},
                pigment(strays.range(.91f,1.93f)),27,4);
        }
    }
    void curls(){
        // A rolled fringe turns back over the hairline. The darker
        // interior is visible between two raised arcs as he looks up.
        V up=top*.69f+ends*.24f;
        V tail=top*.31f+ends*.87f;
        lock({Q{-3,66,71,4.36f},Q{-5,72,92,8.52f},Q{-3,85,101,9.73f},
              Q{8,91,101,10.61f},Q{19,88,98,8.43f},Q{24,80,89,4.75f},
              four(V{20,68,84}+up,.18f)},.72f,13,38,Z,.554f);
        lock({Q{-1,64,69,2.16f},Q{-10,73,98,5.11f},Q{-9,86,105,5.83f},
              Q{0,96,105,5.94f},Q{13,97,104,5.11f},Q{25,90,101,4.17f},
              Q{27,79,94,2.61f},four(V{24,73,85}+up,.064f)},.73f,12,39,Z,.633f);
        lock({Q{-7,73,99,.23f},Q{-10,83,110,1.17f},Q{-6,94,111,1.38f},
              Q{6,99,110,1.09f},Q{17,97,108,.76f},Q{25,92,106,.54f},
              four(V{29,83,100}+up,.028f)},.58f,6,31,Z,1.57f);
        // The crest above the curl breaks in two, sweeps out, and
        // tucks under the side part.
        lock({Q{-14,65,67,4.19f},Q{-22,80,92,9.66f},Q{-16,99,96,12.76f},
              Q{1,116,82,13.98f},Q{26,122,61,13.21f},Q{47,117,44,9.65f},
              Q{64,106,23,5.83f},four(V{77,102,11}+up,.06f)},.742f,15,44,unit(Z+Y),1.02f);
        lock({Q{-24,80,79,1},Q{-30,97,89,5.69f},Q{-20,115,77,7.02f},
              Q{-3,126,61,7.23f},Q{16,131,34,6.61f},
              Q{30,136,13,5.56f},four(V{39,143,-4}+up,.054f)},.588f,11,38,Y,1.19f);
        lock({Q{23,73,79,.89f},Q{32,85,92,7.61f},Q{47,88,86,11.63f},
              Q{61,81,74,10.31f},Q{65,67,69,7.32f},Q{64,53,68,4.83f},
              four(V{59,42,61}+tail,.048f)},.61f,13,41,Z,.873f);
        lock({Q{21,72,78,.23f},Q{29,80,95,2.83f},Q{42,82,94,3.46f},
              Q{54,74,85,2.82f},Q{59,62,80,1.02f},four(V{57,52,77}+tail,.03f)},
              .48f,7,31,Z,1.237f);
        // A group of light-catching fibres at the crest. Anchor both
        // ends to the arc, letting only the last few millimetres lift.
        Dice fine{131145};
        for(int i=0;i<17;i++){
            float q=fine.sym(),r=i<3?.337f:fine.range(.087f,.29f);
            V tone=rgb(i%4?0x7b5943:0xa6876a)*fine.range(.87f,1.28f);
            g.curve({Q{-7,71,76,.07f},Q{-12+q,81,90,r},Q{-10+q,91+q,92+q,r},
                Q{-2+2*q,97+q,92,r},Q{9,98+q,92,.95f*r},Q{20,96+q,91,r*.86f},
                Q{27,89+q,89,r*.64f},four(V{31,82,82}+up,.012f)},Paint(tone,HAIR,.494f),34,5);
        }
        // Shorter ridges run with the grain of the temple. Vary
        // overlap and comb angle so they do not read as parallel fins.
        for(float s:{-1.f,1.f}){
            V side=unit(s*X+.47f*Z);
            lock({Q{58*s,63,43,.47f},Q{70*s,47,46,7.73f},Q{76*s,25,36,10.86f},
                Q{78*s,6,23,7.96f},Q{75*s,-8,14,4.38f},Q{71*s,-21,13,.36f}},
                .512f,9,34,side,.727f);
            for(int j=0;j<5;j++){
                float k=9.35f*j;
                float y=16+k+fine.sym()*2.44f;
                float start=32-.48f*k;
                V n=unit(s*X+(.47f-.017f*k)*Z);
                float shift=7.1f*sinf(j*1.12f+s);
                lock({Q{s*68,y+11,start+3,1.24f},Q{s*79,y+6,start+5,5.31f},
                    Q{s*(86.7f+shift*.53f),y+2,start-7,7.14f},
                    Q{s*(86+shift*.71f),y-4,start-19,5.67f},Q{s*82,y-12,start-29,2.92f},
                    four(V{s*84,y-13,start-39}+up*.3f,.11f)},.686f,7,31,n,.914f+fine.sym()*.177f);
            }
        }
    }
    void returnCurl(){
        // The curl closest to the brow comes forward on the left, then
        // rolls away on the right. A second arc sits below and behind
        // it. The thin upper loop picks up the window in profile.
        V move=top*.43f+ends*.36f;
        lock({Q{-9,67,81,2.27f},Q{-13,74,100,8.34f},Q{-12,86,106,9.41f},
            Q{-4,91,111,8.72f},Q{9,93,112,7.47f},Q{21,89,107,6.57f},
            Q{24,78,99,4.23f},four(V{23,71,84}+move,.038f)},.68f,12,42,Z,.49f);
        lock({Q{1,68,88,.42f},Q{-8,77,110,5.17f},Q{-3,88,113,6.46f},
            Q{7,92,113,6.89f},Q{18,87,103,6.47f},Q{22,74,93,3.84f},
            four(V{28,71,84}+move,.028f)},.65f,11,36,Z,.691f);
        lock({Q{-11,70,90,.61f},Q{-18,75,111,4.29f},Q{-18,88,121,4.98f},
            Q{-5,97,125,4.49f},Q{10,98,124,4.01f},Q{22,92,121,3.98f},
            Q{31,83,112,2.31f},four(V{32,76,99}+move,.042f)},.73f,12,46,Z,1.43f);
        lock({Q{-12,76,81,1.16f},Q{-29,79,94,7.51f},Q{-36,98,91,10.16f},
            Q{-26,116,72,9.84f},Q{-4,128,54,9.03f},Q{27,129,22,6.31f},
            four(V{48,123,3}+move,.078f)},.673f,13,45,unit(Y+Z),1.234f);
        lock({Q{20,66,73,2.13f},Q{30,80,101,5.93f},Q{42,82,98,5.18f},
            Q{46,77,91,4.48f},Q{49,68,87,2.69f},
            four(V{51,51,80}+move,.053f)},.61f,11,37,Z,1.248f);
        lock({Q{8,80,79,2.89f},Q{26,95,90,7.94f},Q{51,104,83,8.87f},
            Q{72,110,42,6.28f},Q{86,112,17,4.68f},
            four(V{94,119,-8}+move,.023f)},.681f,12,45,unit(Y+Z),1.12f);
        V left=unit(-X+Z*.45f);
        lock({Q{-36,71,47,2.32f},Q{-54,82,66,9.11f},Q{-76,88,54,8.71f},
            Q{-91,78,39,7.08f},Q{-98,60,28,4.81f},Q{-101,51,24,2.99f},
            four(V{-108,50,18}+move,.086f)},.784f,13,41,left,1.29f);
        lock({Q{-52,62,39,.97f},Q{-65,60,49,7.27f},Q{-78,53,43,8.64f},
            Q{-87,44,34,6.61f},Q{-91,31,26,3.14f},
            four(V{-93,28,24}+move,.062f)},.742f,10,37,left,1.048f);
        lock({Q{-68,36,33,1.02f},Q{-79,45,36,6.98f},Q{-88,55,39,5.19f},
            Q{-94,68,44,3.46f},four(V{-87,76,51}+move,.037f)},.741f,8,35,left,.837f);
        Dice strays{37820};
        for(int i=0;i<23;i++){
            float j=strays.sym(),q=strays.sym(),r=i<3?.41f:strays.range(.081f,.28f);
            auto tint=pigment(strays.range(1.52f,3.72f));
            g.curve({Q{-11,69,82,.069f},Q{-19.6f+j,78,95+q,r},Q{-17+j,91+q,99+q,r},
                Q{-8+2*j,98+q,102+q,r},Q{6,100+q,102+q,.98f*r},Q{19,96+q,101+q,r*.86f},
                Q{29,89+q,96+q,r*.64f},four(V{32,79,89}+move,.009f)},tint,34,5);
        }
    }
    void taper(){
        // Waves narrow into the sideburn above each ear. Higher up, the
        // lifted points turn towards the occiput in alternating directions.
        for(float s:{-1.f,1.f}){
            V side=unit(s*X-.34f*Z),sweep=unit(s*X+.69f*Y);
            float sidePart=s>0?1:.76f;
            V shift=ends*.27f+top*.33f;
            lock({Q{s*31,92,42,4},Q{s*53,96,40,12},Q{s*69,85,26,14},
                  Q{s*83,77,3,14},Q{s*85,65,-24,10.2f},Q{s*78,59,-53,6},
                  four(V{s*81,46,-73}+shift,.037f)},.714f,12,39,sweep,.987f);
            lock({Q{s*53,76,37,3},Q{s*69,78,31,10.74f},Q{s*83,68,15,14.47f},
                  Q{s*87,57,-6,12.11f},Q{s*92,51,-29,6},four(V{s*98,52,-46}+shift,.049f)},
                  .669f,11,38,side,1.071f);
            lock({Q{s*48,71,39,5},Q{s*74,65,32,13},Q{s*84,49,18,12.53f},
                  Q{s*84,46,-2,11},Q{s*89,39,-25,8},
                  Q{s*91,28,-46,4},four(V{s*90,19,-57}+shift,.03f)},.722f,10,37,s*X,.8f);
            lock({Q{s*51,55,39,.21f},Q{s*71,51,31,7.12f},Q{s*76,46,29,10.43f},
                  Q{s*83,32,13,11.28f},Q{s*86,22,2,5.86f},Q{s*85,15,-24,.046f}},
                  .637f,8,39,s*X,.84f);
            lock({Q{s*56,42,38,.25f},Q{s*66,36,35,4.31f},Q{s*72,31,30,4.42f},
                  Q{s*78,26,22,5.84f},Q{s*82,13,13,4.02f},Q{s*79,9,1,.034f}},
                  .51f,9,32,unit(s*X+Z*.416f),.927f);
            lock({Q{s*42,57,46,1},Q{s*59,58,52,8.87f},Q{s*67,47,45,9.27f},
                  Q{s*70,34,39,6.25f},Q{s*76,24,27,4.63f},Q{s*76,12,21,.055f}},.673f,9,33,unit(s*X+Z),.816f);
            lock({Q{s*56,57,39,.12f},Q{s*68,49,42,6.71f},Q{s*76,40,33,8.33f},
                  Q{s*82,31,21,6.14f},Q{s*82,22,8,2.9f},Q{s*84,17,-4,.05f}},.62f,9,29,s*X,1.018f);
            lock({Q{s*53,74,47,2},Q{s*73,64,36,7*sidePart},Q{s*83,59,28,8*sidePart},
                  Q{s*91,60,10,5.27f*sidePart},four(V{s*95,68,0}+shift,.049f)},.57f,8,29,s*X,1.144f);
            lock({Q{s*67,83,13,2},Q{s*80,82,-12,9},Q{s*82,71,-34,12},
                  Q{s*79,58,-53,9.31f},Q{s*84,49,-70,5},
                  four(V{s*86,50,-87}+shift,.047f)},.547f,10,35,sweep,1.01f);
            lock({Q{s*34,104,-22,2},Q{s*57,96,-31,12},Q{s*64,83,-53,13.2f},
                  Q{s*65,69,-67,10.6f},Q{s*69,59,-82,5.51f},
                  four(V{s*78,60,-93}+shift,.077f)},.591f,11,35,sweep,.866f);
            lock({Q{s*54,62,-42,3},Q{s*71,58,-58,10},Q{s*78,42,-62,11},
                  Q{s*81,24,-65,7.33f},Q{s*81,13,-72,4.61f},Q{s*74,2,-79,.064f}},
                  .656f,8,33,side,.941f);
        }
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
            // An extra curl on each side catches the rim below the ear.
            lock({Q{s*59,19,-35,.63f},Q{s*73,-2,-41,8},Q{s*68,-25,-42,8.71f},
                  Q{s*65,-40,-47,5.56f},Q{s*57,-51,-44,3.24f},Q{s*49,-62,-46,.057f}},.7f,9,38,unit(s*X-Z),.915f);
            lock({Q{s*36,8,-61,2},Q{s*59,-9,-65,10},Q{s*61,-29,-58,8.53f},
                  Q{s*55,-48,-58,6.3f},Q{s*46,-61,-49,3.13f},Q{s*39,-66,-44,.043f}},.682f,9,38,unit(s*X-Z),1.13f);
            // Snap the sideburn into three overlapping partings. The
            // forward edge is fine and uneven. Leave the helix exposed.
            V normal=unit(s*X+.38f*Z);
            lock({Q{s*59,47,31,1},Q{s*74,33,33,6.23f},Q{s*76,15,22,7},
                  Q{s*76,1,19,6.1f},Q{s*73,-21,13,.079f}},.43f,12,27,normal,.84f);
            lock({Q{s*54,46,38,.17f},Q{s*69,36,42,3.61f},Q{s*74,25,34,4.61f},
                  Q{s*74,14,26,3.21f},Q{s*75,-2,23,.04f}},.42f,10,27,normal);
            lock({Q{s*69,18,19,1.2f},Q{s*78,6,20,4.13f},Q{s*75,-8,15,3.62f},Q{s*72,-22,13,.084f}},.39f,7,19,normal,.843f);
            for(int i=0;i<26;i++){
                float shift=fine.range(-5.67f,5.67f);
                float y=fine.range(-20.9f,-11.8f);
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
        if(h.who==JUNE){upsweep();sideRolls();}else roots();
        if constexpr(highDetail)nape();
        if(h.man){
            waves();hairline();
            if constexpr(highDetail)babyHair();
            temples();curls();returnCurl();
        }
        else{
            if(h.kid)sweep();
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
            }else chignon();
            fringe();

            wisps();temples();looseTurns();gather();foldBack();templePart();
        }
    }
};
} // namespace jf
