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
        :h(model),g(m),base(rgb(h.elder?0x716961:h.man?0x241917:0x1d1519)),sway(lateral),lag(vertical){}
    Paint pigment(float scale){return Paint(base*scale,HAIR,.46f);}
    static V axis(V p){return unit((p-V{0,9,-12})*V{1.2f,.84f,1.f});}
    void lock(const vector<Q>& keys,float flat=.54f,int strands=6,int n=29,V guide={},float gain=1){
        if(len(guide)<.1f)guide=axis(keys[keys.size()/2].xyz);
        float phase=rng.range(1,37);
        auto trace=[&](float t){Q a=spline(keys,t);a.w=std::max(.025f,a.w);return a;};
        g.tube(n,14,trace,pigment(rng.range(.84f,1.25f)*gain),guide,flat,phase);
        for(int i=0;i<strands;i++){
            float f=(i+rng())/strands*2.f-1.f;
            float lift=rng.range(.93f,1.07f),jiggle=rng.range(-.17f,.17f);
            bool stray=i==0||i==strands-1;
            float free=stray?rng.range(.4f,4.4f):rng.range(.08f,1.2f);
            float thick=stray?rng.range(.074f,.205f):rng.range(.11f,.44f);
            float wave=rng.range(2.3f,6.8f),offset=rng.range(0,tau);
            auto strand=[&](float t){
                Q a=trace(t);
                V d=unit(trace(t+.008f).xyz-trace(t-.008f).xyz);
                V u=unit(cross(guide,d),X),v=unit(cross(d,u));
                float q=f+jiggle*sinf(t*wave+offset),out=free*sinf(t*pi);
                V p=a.xyz+a.w*(q*u+root(1-sq(q))*v*flat*lift)+out*(v+sinf(offset+t*wave)*u);
                return four(p,thick*(.08f+.92f*ss(1,.64f,t)*ss(0,.16f,t)));
            };
            g.tube(n-2,3,strand,pigment(rng.range(.78f,1.75f)*gain),guide,1,phase);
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
        float p=h.elder?3.4f:h.man?10.4f:12.f;
        float x=(80.6f+(h.elder?6.f:0.f)+k*p)*co*sinf(a);
        float z=-9+(94.5f+k*p)*co*cosf(a);
        y+=p*sinf(b)*k;
        V pos={x,y,z};
        return pos+lift*axis(pos);
    }
    void roots(){
        g.patch(142,46,[&](float u,float t){
            float a=(u-.5f)*tau;
            V p=dome(a,t,-.25f);
            return Vertex(p,pigment(.89f),Q{u*11,t,30*t,3.f});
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
        lock({Q{31,81,53,4},Q{4,79,70,14},Q{-23,60,77,19},Q{-44,40,71,12},Q{-66,25,52,4},Q{-74,15,35,.13f}},.65f,21,41,Z);
        lock({Q{26,82,58,6},Q{13,76,74,13},Q{-4,55,83,14},Q{-29,35,81,8},Q{-51,26,68,2.7f},Q{-62,22,51,.1f}},.43f,19,37,Z,1.08f);
        lock({Q{29,78,64,3},Q{24,69,76,7},Q{11,47,83,7},Q{-5,33,85,4},Q{-20,25,82,.1f}},.48f,10,31,Z);
        lock({Q{28,80,56,8},Q{49,75,53,14},Q{70,52,40,19},Q{78,23,30,12},Q{78,-14,22,2},Q{73,-21,25,.1f}},.69f,16,39,unit(X+Z));
        lock({Q{29,82,60,4},Q{45,70,64,11},Q{59,53,59,13},Q{69,24,46,8.5f},Q{76,6,32,.15f}},.6f,14,32,unit(X+Z));
        for(float s:{-1.f,1.f}){
            float l=s<0?1.f:.88f;
            V f=V{s,0,.65f};
            lock({Q{s*64,44,45,6},Q{s*72,21,39,10},Q{s*75,-5,31,9},Q{s*70,-28,37,6},
                Q{s*63+sway*.66f,-50*l,44,3.12f},Q{s*69+sway,-78*l+lag,46,.055f}},.57f,13,42,unit(f));
            lock({Q{s*77,11,29,4},Q{s*78,-7,25,4},Q{s*75,-29,28,3.1f},
                Q{s*70+sway,-46*l,34,1.91f},Q{s*71+sway,-61*l+lag,41,.044f}},.55f,6,28,unit(f));
            for(int j=0;j<6;j++){
                float x=s*rng.range(69,77);
                g.curve({Q{x,6,-36,.43f},Q{x,-26,-40,.35f},Q{x-s*10,-46,-37,.24f},Q{x-s*9+sway,-63+lag,-29,.04f}},pigment(rng.range(.9f,1.56f)),24,5);
            }
        }
    }
    void waves(){
        // Wavy grown-out top with the part slightly to his left. The shorter
        // individual temple locks comb back and down into the nape.
        for(float s:{-1.f,1.f}){
            for(int j=0;j<15;j++){
                float a=s*(.86f+2.24f*j/14);
                for(int l=0;l<3;l++){
                    float k=.22f*l+rng.range(.0f,.07f);
                    V p=dome(a,k),d=axis(p);
                    V start=dome(a-.12f*s,k+.35f),end=dome(a+.16f*s,k);
                    float r=rng.range(6.5f,12.6f);
                    lock({four(start-4*d,3),four(mix(start,p,.41f)+d*2,r),
                        four(mix(p,end,.42f)+d*4+Y*9,r*.72f),four(end-d*1.4f,.06f)},.56f,3,18,d);
                }
            }
        }
        for(int i=0;i<12;i++){
            float x=i/11.f;
            float z=62-134*x;
            float y=121-35*sq((x-.47f)*2)+rng.range(-3,5),k=rng.range(11,16);
            float drift=rng.range(-8,5);
            lock({Q{55,y-28,z,7},Q{38+drift,y-4,z+3,k},Q{4+drift,y+7,z-6,k+3},
                   Q{-35,y-1,z+2,k},Q{-62,y-20,z,10},Q{-75,y-45,z-5,.07f}},
                   .78f,8,31,Y);
        }
        lock({Q{32,83,50,6},Q{4,94,64,16},Q{-28,83,75,21},Q{-42,69,70,14},Q{-47,64,57,2}},.89f,21,36,Z);
        lock({Q{43,83,23,7},Q{21,108,43,17},Q{-18,108,63,20},Q{-50,89,63,15},Q{-64,66,47,10},Q{-72,43,34,.2f}},.68f,14,38,Z);
        lock({Q{-10,70,71,7},Q{-16,85,85,13},Q{4,98,79,15},Q{27,96,69,13},Q{49,91,56,10},Q{73,99,33,.15f}},.72f,14,36,Y);
        lock({Q{8,66,68,4},Q{28,83,77,13},Q{49,73,66,16},Q{64,57,51,11},Q{63,34,53,.18f}},.72f,16,35,Z);
        lock({Q{13,73,68,4},Q{34,76,77,7},Q{47,65,73,6},Q{51,46,68,.05f}},.58f,9,32,Z);
        lock({Q{-48,78,53,5},Q{-61,73,65,10},Q{-73,62,53,13},Q{-75,37,42,.13f}},.7f,10,28,Z);
        for(float s:{-1.f,1.f})
            lock({Q{s*79,38,21,8},Q{s*81,16,22,9},Q{s*80,-5,19,7},Q{s*76,-19,16,1.3f}},.39f,9,19,s*X);
    }
    void build(){
        roots();
        if(h.elder)return;
        if(h.man){
            waves();
            for(int j=0;j<13;j++){
                float k=rng.range(-62,48),a=rng.range(89,116),w=rng.range(1.2f,3.7f);
                lock({Q{k+20,a-22,28,w},Q{k+6,a+2,40,w*1.4f},Q{k-17,a+12,31,w*.57f},Q{k-38,a+rng.sym()*18,25,.12f}},.48f,4,26,Y);
            }
        }
        else{
            sweep();
            if(h.kid){
                for(float s:{-1.f,1.f})knot({s*61,81,-49},31);
            }else knot({-11,117,-71},38.f);
            fringe();
        }
    }
};
} // namespace jf
