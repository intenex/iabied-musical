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
    float sway,lag;
    Groom(const Head& model,Mesh& m,float lateral=0,float vertical=0)
        :h(model),g(m),base(rgb(h.elder?0x716961:h.man?0x30231e:0x241b1b)),sway(lateral),lag(vertical){}
    Paint pigment(float scale){return Paint(base*scale,HAIR,.46f);}
    static V axis(V p){return unit((p-V{0,9,-12})*V{1.2f,.84f,1.f});}
    struct StrandSection {V p,d,u,v;float r;};
    void lock(const vector<Q>& keys,float flat=.54f,int strands=6,int n=29,V guide={},float gain=1){
        // Each parting is combed outwards from its middle, parallel
        // transporting a ribbon section so a wave cannot flip mid curl.
        vector<StrandSection> field(n+1);
        for(int j=0;j<=n;j++){
            Q q=spline(keys,float(j)/n);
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
        auto dye=pigment(rng.range(.81f,1.39f)*gain);
        auto emit=[&](V p,V normal,V tangent,Paint pigment,float u,float v){
            V t=g.f.normal(tangent);
            Vertex pt(p,pigment,Q{u,v,t.x,t.y},normal);
            pt.c.w=t.z;
            return pt;
        };
        g.patch(15,n,[&](float u,float t){
            int j=int(roundf(n*t));auto& q=field[j];
            float a=u*tau;
            float ca=cosf(a),sa=sinf(a);
            V radial=q.u*sa+q.v*(ca*flat);
            float waves=1+.033f*sinf(6*a+phase+t*4)+.026f*cosf(9*a+t*5);
            V p=q.p+radial*(q.r*waves);
            float dr=field[std::min(n,j+1)].r-field[std::max(0,j-1)].r;
            float length=std::max(.8f,len(field[std::min(n,j+1)].p-field[std::max(0,j-1)].p));
            V normal=unit(q.u*(sa*flat)+q.v*ca-q.d*(.5f*dr/length));
            return emit(p,normal,q.d,dye.tint(.72f+.28f*ss(.015f,.27f,t)),phase+u,t);
        },true,-1);
        // A second set of tapered individual fibres breaks the silhouette.
        // The cross section is a thin lenticular ribbon, feathered towards
        // the tip. It follows the same comb and keeps its own highlights.
        int fibers=std::max(5,int(strands*1.48f));
        for(int i=0;i<fibers;i++){
            float a0=(float(i)+rng())/fibers*pi*1.24f-pi*.62f;
            float lift=rng.range(.92f,1.05f),drift=rng.range(-.137f,.137f);
            bool stray=i<2||i>=fibers-2;
            float loose=stray?rng.range(.76f,4.46f):rng.range(.18f,1.03f);
            float thick=stray?rng.range(.065f,.188f):rng.range(.112f,.385f);
            float wave=rng.range(2.6f,6.8f),offset=rng.range(0,tau);
            auto tone=pigment(rng.range(.68f,1.78f)*gain);
            int cuts=n>24?n/2+4:n;
            g.patch(2,cuts,[&](float u,float t){
                float k=t*n;
                int j=std::min(n-1,int(k));auto& l=field[j];auto& r=field[j+1];
                auto p=mix(l.p,r.p,k-j),d=mix(l.d,r.d,k-j),U=mix(l.u,r.u,k-j),V0=mix(l.v,r.v,k-j);
                float rad=mix(l.r,r.r,k-j);
                float a=a0+drift*sinf(t*wave+offset);
                float sa=sinf(a),ca=cosf(a);
                V normal=unit(U*(sa*flat)+V0*ca);
                V axis=unit(U*ca-V0*(sa*flat));
                V center=p+rad*(sa*U+ca*V0*(flat*lift))+loose*sinf(pi*t)*(normal+axis*.36f*cosf(t*wave+offset));
                float x=2*u-1;
                float size=thick*(.06f+.94f*ss(1,.73f,t)*ss(.0f,.18f,t));
                V edge=center+size*(axis*x+normal*(.61f*(1-x*x)));
                return emit(edge,unit(normal+axis*x),d,tone,phase+a0+u*.003f,t);
            });
        }
    }
    float line(float a)const{
        float q=fabsf(a);
        // Widow's peak, temples, sideburn in front of the ear and nape.
        static constexpr P data[]={{0,63},{.42,68},{.81,57},{1.02,44},{1.25,13},{1.36,-10},
            {1.52,4},{1.71,7},{1.9,-18},{2.1,-48},{2.55,-62},{pi,-63}};
        return profile(data,q)+1.4f*sinf(7*a)+.61f*sinf(18*a)+(h.elder?11*ss(1,.3f,q):0);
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
        return pos+lift*axis(pos);
    }
    void roots(){
        g.patch(142,46,[&](float u,float t){
            float a=(u-.5f)*tau;
            V p=dome(a,t,-.18f);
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
                V goal={-6+17*sinf(a+.42f)+sway,102+12*cosf(a)+lag,-68+13*cosf(a)};
                V normal=axis(p);
                p=mix(p,goal,ss(.46f,1,t));
                p+=normal*(6.f*sinf(t*pi)-2.8f*cosf(t*pi*.5f));
                c.push_back(four(p,(3.f+7.95f*powf(sat(sinf(pi*t)),.48f))*k));
            }
            lock(c,.39f,6,28,axis(c[2].xyz));
        }
    }
    void knot(V center,float radius){
        center+=V{sway*1.36f,lag,0};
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
        for(float s:{-1.f,1.f}){
            float l=s<0?1.f:.88f;
            V f=V{s,0,.65f};
            lock({Q{s*64,44,45,6},Q{s*72,21,39,10},Q{s*75,-5,31,9},Q{s*70,-28,37,6},
                Q{s*65+sway*.66f,-52*l,44,3.2f},Q{s*68+sway,-82*l+lag,46,.055f}},.57f,13,42,unit(f));
            lock({Q{s*77,11,29,4},Q{s*78,-7,25,4},Q{s*75,-29,28,3.1f},
                Q{s*70+sway,-46*l,34,1.91f},Q{s*71+sway,-61*l+lag,41,.044f}},.55f,6,28,unit(f));
            for(int j=0;j<6;j++){
                float x=s*rng.range(69,77);
                g.curve({Q{x,6,-36,.43f},Q{x,-26,-40,.35f},Q{x-s*10,-46,-37,.24f},Q{x-s*9+sway,-63+lag,-29,.04f}},pigment(rng.range(.9f,1.56f)),24,5);
            }
        }
    }
    void waves(){
        // The part is slightly left of centre. Lock lengths, roots and curl
        // phases vary independently to avoid rows of identical scallops.
        for(float s:{-1.f,1.f}){
            for(int j=0;j<32;j++){
                float f=float(j)/32;
                float a=s*(.81f+2.32f*f+rng.sym()*.063f);
                float bank=rng.range(.34f,.53f);
                float run=rng.range(.32f,.62f);
                float r=rng.range(8.68f,15.f);
                float l=rng.range(.015f,.13f);
                V d=axis(dome(a,.16f));
                float v=rng.range(-2.f,3.7f);
                lock({four(dome(a-s*.28f,bank,-4),.23f),
                      four(dome(a-s*.07f,bank*.66f,1.7f),r*.85f),
                      four(dome(a+s*.19f,bank*.38f,4.2f+v),r),
                      four(dome(a+s*run*.82f,l+.08f,2.1f),r*.62f),
                      four(dome(a+s*run,l,-3.28f),.14f)},.42f,4,16,d);
            }
            for(int j=0;j<24;j++){
                float a=s*(.73f+2.62f*(float(j)+rng())/24);
                float k=rng.range(.33f,.64f),r=rng.range(10.1f,17.6f);
                float curve=rng.range(.41f,.76f);
                V d=axis(dome(a,k));
                lock({four(dome(a-s*.27f,k+.28f,-4),1),
                    four(dome(a-s*.09f,k+.135f,2),r),
                    four(dome(a+s*.12f,k,5.18f),r*.94f),
                    four(dome(a+s*curve*.77f,k-.13f,3.4f),r*.8f),
                    four(dome(a+s*curve,k-.17f,-4.1f),.12f)},.51f,4,17,d);
            }
        }
        for(int i=0;i<11;i++){
            float x=i/10.f,z=46-128*x;
            float y=117-31*sq((x-.45f)*2)+rng.range(-3,5),k=rng.range(13,19);
            float shift=rng.range(-12,8);
            lock({Q{49,y-37,z,2},Q{32+shift,y-9,z+5,k},Q{7+shift,y+4,z-5,k+2},
                  Q{-27,y,z-14,k},Q{-53,y-21,z-19,12},Q{-61,y-47,z-24,.06f}},
                  .77f,8,28,Y);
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
            lock({Q{s*49,65,39,5},Q{s*69,49,43,12},Q{s*78,19,27,10},Q{s*80,2,20,6},Q{s*78,-13,18,1.6f}},.43f,9,21,s*X);
            for(int j=0;j<5;j++){
                float a=s*(1.12f+j*.05f);
                V d=axis(dome(a,.14f));
                lock({four(dome(a-s*.2f,.39f),3),four(dome(a,.23f,6),8),
                      four(dome(a+s*.22f,.14f,3.3f),7),four(dome(a+s*.4f,.06f,-1),.07f)},.54f,5,16,d);
            }
        }
        for(int j=0;j<7;j++){
            float k=rng.range(-38,46),a=rng.range(96,116),w=rng.range(1.2f,3.7f),s=j%2?-1:1;
            lock({Q{k-17*s,a-17,27,w},Q{k-6*s,a+2,38,w*1.66f},Q{k+8*s,a+11,30,w*.75f},Q{k+29*s,a+9+rng.sym()*8,24,.18f}},.48f,4,26,Y);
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
        if(h.man)waves();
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
            }else knot({-11,117,-71},38.f);
            fringe();
        }
    }
};
} // namespace jf
