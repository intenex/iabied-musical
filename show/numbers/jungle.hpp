#pragma once
// No. 05, "Peacock with a tail so big the tiger gets a turn" (59.16–63.12): four shots staged here and cut into the
// three.js film (src/cinema/songs/icecream/sections/v2.ts plays them as plates; docs/numbers.md, "Plates in a film").
//   STRUT  he parades past, his train trailing behind him        "Peacock with a"
//   FAN    from the front: the train goes up and fills the frame "tail so big"
//   EYES   a tiger asleep in the leaves, napkin on, wakes         "the tiger"
//   SHUT   it rises behind the fan, and two paws close it like a book; it has the tail, he has the bill   "gets a turn"
// Nobody is hurt: the joke is the tail, never the bite. No words in the picture (the page writes them).
// Everything is about 1.7 times life: the peacock's crown is at 1.6 m.
#include "bird.hpp"

namespace jf::numbers {
const Plumage PAVO{.breast=0x1546c0,.belly=0x0f3f4a,.back=0x3f8a3a,.wing=0xc9b48a,.tip=0x22b7b0,.mask=0xf6f2e4,.crown=0x1440b4,.beak=0xb9ad98,.iris=0x7a4a1c,.leg=0x8d8276};
const Plumage SHERE{.breast=0xe8842c,.belly=0xfdf3e2,.back=0xe07a22,.wing=0xe8842c,.tip=0x1a1012,.mask=0xfdf3e2,.crown=0xe8842c,.beak=0xd77b72,.iris=0xe8b32c,.leg=0xe8842c};

// A feather whose colour is worked out along it: dye(q,s), q across (-1..1), s from root to tip.
template<class F> void quilled(Mesh& g,V root,V d,V n,float l,float w,float droop,int nu,int nv,F dye,float sheen=.4f,float point=.6f){
    d=unit(d);V side=unit(cross(n,d),X);n=cross(d,side);
    g.patch(nu,nv,[&](float u,float v){
        float q=u*2-1,s=.03f+.97f*v,half=w*powf(sinf(pi*powf(.06f+.93f*s,point+.2f)),.62f)*(s>.985f?.55f:1.f);
        V at=root+d*(l*s)+side*(q*half)-n*(l*droop*s*s+half*.34f*q*q);
        Vertex x(at,Paint(dye(q,s),VELVET,.72f),Q{q,l*s,7.f+.9f*s,sheen});x.n.xyz=unit(n+side*(q*.42f)+d*(droop*s));return x;
    });
}

// ================================================================ the peacock
struct Peacock:Bird {
    struct Act {
        V nose{0,1540,330};         // the middle of his head, on his own ground (feet at 0, facing +z)
        float nod=0,turn=0,tilt=0;  // the head's pose, radians
        float raise=0,open=0;       // the train: 0 trailing on the ground … 1 upright; 0 shut … 1 the whole fan
        float centre=0;             // which way the fan leans (radians, + to his left)
        float ripple=0;             // the shimmer that runs up the feathers
        float crest=.5f;
        V foot[2]{{88,0,20},{-88,0,-20}};float curl[2]{};  // his feet; curl: the toes gathered in the air
        float bob=0,roll=0;         // the body: up (mm), and rolled over the standing leg
    } a;
    Peacock(Mesh& m,const Pose& pose,float time,const Act& act):Bird(m,pose,PAVO,time,3.f),a(act){
        head=Frame{a.nose}.turn(Y,a.turn).turn(X,a.nod).turn(Z,a.tilt);
        head.x*=BIG;head.y*=BIG;head.z*=BIG;raise=a.crest;
    }
    static constexpr float BIG=1.26f;                                         // his head, a little larger than life
    // ---- one tube from the rump to the skull
    static constexpr int N=9;
    std::array<V,N> mid;std::array<P,N> fat;                                  // fat: half its width, half its depth
    void spine(){
        const V b{0,a.bob,0};auto r=[&](float x,float y,float z){return rot(V{x,y,z},Z,a.roll)+b;};
        const V base=head.at({0,-78,-46}),k0=r(0,925,215),k1=r(0,1150,395),k2=base+V{0,-250,-120};
        auto neck=[&](float u){float v=1-u;return k0*(v*v*v)+k1*(3*v*v*u)+k2*(3*v*u*u)+base*(u*u*u);};
        mid={r(0,742,-560),r(0,735,-430),r(0,742,-210),r(0,790,20),neck(0),neck(.26f),neck(.52f),neck(.77f),neck(1)};
        fat={P{24,20},P{118,104},P{208,190},P{226,212},P{180,176},P{114,114},P{78,80},P{68,70},P{80,84}};
    }
    struct Ring_ {V o,x,f,t;float w,d;};
    Ring_ ring_(float v)const{
        float q=sat(v)*(N-1);int i=std::min(int(q),N-2);float u=q-i;auto c=[&](int k){return std::clamp(k,0,N-1);};
        V o=cat(mid[c(i-1)],mid[i],mid[i+1],mid[c(i+2)],u);P w=cat(fat[c(i-1)],fat[i],fat[i+1],fat[c(i+2)],u);
        auto way=[&](int k){return unit(mid[c(k+1)]-mid[c(k-1)]);};
        V t=unit(mix(way(i),way(i+1),u)),x=unit(X-t*t.x);return {o,x,cross(x,t),t,w.x,w.y};
    }
    V hide(float v,float an)const{Ring_ r=ring_(v);return r.o+r.x*(r.w*sinf(an))+r.f*(r.d*cosf(an));}           // an: 0 at the throat and belly, pi along the back
    V off(float v,float an)const{V du=hide(v,an+.04f)-hide(v,an-.04f),dv=hide(std::min(1.f,v+.015f),an)-hide(std::max(0.f,v-.015f),an);V n=unit(cross(du,dv));return dot(n,hide(v,an)-ring_(v).o)<0?-n:n;}
    static V coat(float v,float an,float k){
        const float back=.5f-.5f*cosf(an)+.08f*k;
        V blue=mix(rgb(0x0f3fc4),rgb(0x1a6fe0),sat(.5f+.6f*k)),teal=rgb(0x0a5a72);
        V low=mix(rgb(0x0b3a44),mix(teal,blue,ss(.42f,.56f,v+.02f*k)),ss(.26f,.46f,v+.03f*k));
        V gold=mix(rgb(0x2f8a4a),rgb(0x9aa83a),sat(.5f+.7f*k));
        return mix(low,gold,ss(.52f,.72f,back)*ss(.56f,.44f,v+.03f*k))*(1+.08f*k);
    }
    void trunk(){
        spine();
        g.patch(40,60,[&](float u,float v){float an=u*tau;V n=off(v,an);Vertex x(hide(v,an)-n*10.f,Paint(coat(v,an,0)*.7f,VELVET,.9f),Q{0,0,3,0});x.n.xyz=n;return x;},true);
        Dice d{4409};d();
        constexpr int ROWS=66;
        for(int j=0;j<ROWS;j++){
            const float v=.015f+.965f*j/ROWS;const int n=j<3?20:46;const float neck=ss(.50f,.72f,v);
            for(int i=0;i<n;i++){
                float jig=d.sym(),k=d.sym(),lay=d.sym(),an=(i+(j&1)*.5f+.25f*jig)/n*tau,vv=v+.006f*k,back=.5f-.5f*cosf(an);
                Ring_ r=ring_(vv);V at=hide(vv,an),o=off(vv,an),down=unit(-r.t-o*dot(-r.t,o));down=unit(down+cross(o,down)*(.14f*lay));
                const bool scale=back>.60f&&v<.50f;float size=mix(44.f,23.f,neck)*(scale?1.05f:1.f)*(1+.12f*k);V col=coat(vv,an,k);
                quilled(g,at-o*6.f,down+o*(.10f+.05f*jig),o,size*1.7f,size*.56f,.07f,4,6,[&](float q,float s){
                    if(scale){float rim=ss(.66f,.90f,s+.10f*q*q);return mix(mix(col*1.25f,rgb(0xd8b84a),.35f*bell((s-.5f)/.2f)),rgb(0x10302a),rim*.85f);}
                    return mix(col*.78f,mix(col*1.25f,rgb(0x23c2d6),.22f*neck+.10f*sat(k)),ss(.35f,1,s));},scale?.75f:.85f,.72f);
            }
        }
    }
    void wings(){
        Dice d{733};d();
        for(float s:{1.f,-1.f}){
            // the long flight feathers, chestnut, folded along the flank
            for(int k=0;k<7;k++){float an=s*(1.05f+.10f*k),v=.375f-.012f*k;V n=off(v,an),at=hide(v,an)+n*(10+3.f*k);
                V dir=unit(-ring_(v).t+V{0,-.10f+.045f*k,0}+n*.03f);
                quilled(g,at,dir,n,360-16.f*k,27,.03f,4,10,[&](float q,float u){return mix(rgb(0x7a3f1c),rgb(0xd08a48),.35f+.4f*u-.25f*fabsf(q));},.5f,.62f);}
            // barred cream coverts over them, five rows lapping backwards
            for(int j=0;j<8;j++)for(int k=0;k<9;k++){
                float v=.27f+.034f*j+.004f*d.sym(),an=s*(1.02f+.135f*k+.06f*(j&1)+.02f*d.sym());V n=off(v,an),at=hide(v,an)+n*(20+1.5f*j);
                V dir=unit(-ring_(v).t+n*.06f+V{0,-.12f,0});float ph=d()*tau;
                quilled(g,at,dir,n,118,31,.07f,4,14,[&](float q,float u){float bar=ss(-.15f,.35f,sinf(u*19+ph+1.6f*q*q));return mix(rgb(0x2c2a30),rgb(0xeee0bd),bar);},.35f,.70f);
            }
            // a sweep of blue-green shoulder over the front of the wing
            for(int j=0;j<4;j++)for(int k=0;k<8;k++){float v=.50f+.018f*j,an=s*(1.10f+.14f*k+.07f*(j&1));V n=off(v,an),at=hide(v,an)+n*(20+2.f*j);
                quilled(g,at,unit(-ring_(v).t+n*.08f),n,86,27,.08f,4,6,[&](float,float u){return mix(rgb(0x0f4f8a),rgb(0x1fb0a4),u);},.9f,.72f);}
        }
    }
    void legs(){
        Paint horn(rgb(0x9a8e80),MATTE,.42f);Dice d{99};d();
        for(int i:{0,1}){
            const float s=i?-1:1;V foot=a.foot[i],hip=rot(V{s*104,700,-30},Z,a.roll)+V{0,a.bob,0};
            // The shank leans back to the hock, as a bird's does, and the hock closes when the foot comes up.
            const float up=sat(foot.y/150);V ankle=foot+V{0,46,-8};
            V hock=ankle+unit(V{(hip.x-ankle.x)*.25f,300,-120-90*up})*(300.f);
            V knee=mix(hip,hock,.40f)+V{s*10,20,88};
            // drumstick
            g.curve({four(hip,104),four(knee,88),four(mix(knee,hock,.55f),52),four(hock+V{0,30,4},22)},Paint(rgb(0x12363e),VELVET,.9f),14,16,Z);
            for(int j=0;j<11;j++)for(int k=0;k<20;k++){
                float f=(j+.5f)/11,an=(k+.5f*(j&1)+.3f*d.sym())/20*tau;V p=f<.45f?mix(hip,knee,f/.45f):mix(knee,hock,(f-.45f)/.55f),ax=unit(f<.45f?knee-hip:hock-knee);
                V x=unit(cross(ax,Z),X),y=cross(ax,x),o=x*cosf(an)+y*sinf(an);float r=mix(98.f,24.f,ss(.25f,1,f));float e=d.sym();
                quilled(g,p+o*(r-4),ax+o*.12f,o,mix(62.f,38.f,f),mix(20.f,12.f,f),.08f,4,4,[&](float,float u){return mix(rgb(0x123a40),rgb(0x2f6f62),u)*(1+.12f*e);},.4f);
            }
            g.curve({four(hock+V{0,18,4},17),four(hock,17),four(mix(hock,ankle,.4f),12.5f),four(ankle,14)},horn,14,12,Z,.9f);
            for(int k=0;k<12;k++){V o=mix(hock,ankle,(k+.8f)/12.5f)+V{0,0,10};g.oval(o,{9.5f,9,6},Paint(rgb(0xb0a494)*(.94f+.08f*(k&1)),MATTE,.38f),10,6);}
            const float yaw[4]={-.52f,.0f,.52f,pi},size[4]={104,128,104,60},c_=a.curl[i];
            for(int k=0;k<4;k++){V dir{sinf(yaw[k]*(1-.7f*c_)),-1.25f*c_,cosf(yaw[k]*(1-.7f*c_))};dir=unit(dir);float l=size[k];
                V a1=foot+dir*(l*.32f)+Y*18.f,a2=foot+dir*(l*.68f)+Y*11.f,a3=foot+dir*(l*.95f)+Y*6.f,a4=foot+dir*(l*1.16f)-Y*(1.f+14*c_);
                g.curve({four(ankle,13),four(a1,11.5f),four(a2,10),four(a3,8)},horn,12,10,Y,.86f);
                g.curve({four(a3-dir*4.f,7.5f),four(mix(a3,a4,.55f)+Y*3.f,5),four(a4,.8f)},Paint(rgb(0x4a423c),MATTE,.25f),8,9,Y,.8f);}
        }
    }
    // ---- the train
    struct Quill {float th,l;int row,k;float dice;};
    static const vector<Quill>& quills(){
        static const vector<Quill> all=[]{vector<Quill> q;Dice d{2718};d();const int n[8]={37,35,33,30,26,22,18,14};const float l[8]={1800,1640,1480,1315,1145,975,810,650};
            for(int r=0;r<8;r++)for(int k=0;k<n[r];k++)q.push_back({(k/(n[r]-1.f)*2-1)*(1.80f-.045f*r)*((r&1)?.985f:1.f),l[r]*(1+.018f*d.sym()),r,k,d.sym()});return q;}();
        return all;
    }
    struct Reed {V o,d,side,n;};
    V root()const{return rot(V{0,815,-372},Z,a.roll)+V{0,a.bob,0};}
    Reed reed(const Quill& q,float s)const{
        const float rise=a.raise,wide=mix(.055f,1.f,a.open);
        // each row goes up a little after the one behind it
        const float up=ss(0,1,sat(rise*1.25f-.25f*(q.row/7.f)));
        float th=q.th*wide+a.centre*up+.010f*a.ripple*sinf(t*13-q.row*.9f+q.th*5);
        const float lean=mix(1.75f,.13f-.05f*q.row/7,up);
        auto spot=[&](float w){
            V d=V{sinf(th),cosf(th)*cosf(lean),-cosf(th)*sinf(lean)};
            V open=root()+d*(q.l*w+34)+Z*(14.f*q.row+6*q.dice)*up;
            open.z-=60*w*w*up*(1-.4f*fabsf(q.th));                                                      // the tips lean back a little
            open.y-=70*w*w*sq(sinf(th))*up;                                                             // and the side ones hang
            // trailing: off the rump, down in one long line, and along the ground
            float h=.5f+.5f*q.th/1.8f,x=q.l*w*(.97f-.20f*sq(h*2-1));V lie=root()+V{(h*2-1)*(110+.33f*x-.20f*std::max(0.f,x-900))+10*q.dice,0,-x};
            lie.y=mix(root().y-10,16.f+5.f*(7-q.row)+7*q.dice+(40+70*ss(900,300,x))*(1-sq(h*2-1)),ss(-120,1080,x));
            return mix(lie,open,up);
        };
        V o=spot(s),d=unit(spot(s+.02f)-spot(s-.02f));
        V face=mix(V{0,1,-.15f},V{-sinf(th)*.10f,.10f,1},up);V side=unit(cross(face,d),X);
        return {o,d,side,cross(d,side)};
    }
    void eyespot(const Reed& e,float r,float glow){ // the eye at the end of a feather, ring by ring
        struct Band {float at;unsigned c;};static const Band band[]={{0,0x0b0f4a},{.34f,0x101a6e},{.40f,0x0f8fb4},{.60f,0x17b0ac},{.66f,0x8a4a1c},{.82f,0xa8742c},{.88f,0x77882f},{1.f,0x2a7038}};
        g.patch(26,14,[&](float u,float v){
            float an=u*tau,q=v,notch=(q<.5f?.16f*ss(.9f,1.f,-cosf(an))*q:0);                            // the dark heart has a nick at its foot
            V at=e.o+e.side*(sinf(an)*r*.80f*q)+e.d*((cosf(an)*r*1.06f+notch*r)*q+r*.10f*(1-q))+e.n*(4.5f+3*(1-q*q));
            V c0=rgb(band[0].c);for(int i=1;i<8;i++)c0=mix(c0,rgb(band[i].c),ss(band[i].at-.035f,band[i].at+.005f,q));
            Vertex x(at,Paint(c0*((1+glow)*mix(.62f,1.f,ss(.2f,.8f,a.raise))),VELVET,.4f),Q{0,0,2,0});x.n.xyz=unit(e.n+e.side*(sinf(an)*.22f*q)+e.d*(cosf(an)*.22f*q));return x;},true);
    }
    void train(){
        for(const auto& q:quills()){
            Dice d{uint32_t(q.row*977+q.k*131+17)};d();
            const V stem=mix(rgb(0xd9cf9a),rgb(0x8fae5a),.4f);
            g.tube(10,5,[&](float u){Reed r=reed(q,u*.965f);return four(r.o,mix(4.2f,1.7f,u));},Paint(stem,MATTE,.45f),X);
            // loose barbs both sides, longer towards the eye, and a fringe that closes over it
            constexpr int B=40;
            for(int i=0;i<B;i++)for(float s:{-1.f,1.f}){
                float u=.10f+.885f*(i+.5f*d())/B;Reed r=reed(q,u);float l=mix(46.f,124.f,ss(.05f,.80f,u))*(1+.14f*d.sym())*mix(1.f,.86f,ss(.93f,1,u)),lift=mix(.95f,1.9f,ss(.82f,1.f,u)),k=d();
                V way=unit(r.side*s+r.d*lift+r.n*(.10f*d.sym()));V low=mix(rgb(0x1f6f3e),rgb(0x5f8a2c),k),high=mix(rgb(0xa88a34),rgb(0x2fa05e),d());
                g.patch(1,3,[&](float x,float v){float w=8.4f*(1-.70f*v);V at=r.o+way*(l*v)+r.d*((x-.5f)*w)+r.d*(l*.16f*v*v);Vertex p(at,Paint(mix(low,high,v)*((.62f+.50f*v)*mix(.55f,1.f,ss(.2f,.8f,a.raise))),MATTE,.42f),Q{});p.n.xyz=unit(r.n+r.d*(.25f*s*(x-.5f)));return p;});
            }
            eyespot(reed(q,.945f),mix(70.f,86.f,1-q.row/7.f),.10f*a.ripple*sinf(t*13-q.row*.9f+q.th*5));
        }
        // the gold-green scales over the roots
        for(int j=0;j<6;j++){const int n=17+3*j;for(int k=0;k<n;k++){
            float th=(k/(n-1.f)*2-1)*1.72f;Quill q{th,1000,6,0,0};float s=.52f-.085f*j;Reed r=reed(q,s*.62f);float e=sinf(k*7.1f+j*3);
            quilled(g,r.o+r.n*(10+4.f*j),r.d,r.n,150-9.f*j,46-2.f*j,.05f,4,8,[&](float x,float u){return mix(mix(rgb(0x2f8a4e),rgb(0xb9b03e),.5f+.35f*e),rgb(0x0e3a30),.85f*ss(.74f,.94f,u+.08f*x*x));},.85f,.74f);}}
    }
    // ---- the head
    static constexpr float WX=96,WY=94,WZ=112;
    V dome(V n)const{return {n.x*WX,n.y*WY,n.z*WZ+8*ss(.5f,1,n.z)};}
    V eyeAt(float s)const{return {s*45,10,72};}
    V crownDye(V n,float k)const{
        V blue=mix(rgb(0x0f3cc0),rgb(0x1d7ae4),sat(.5f+.7f*k));
        // bare white skin over and under the eye, a dark stripe through it
        float e=fabsf(n.x)-.42f,up=n.y-.13f;float over=bell((up-.46f+.10f*e)/.13f)*ss(-.30f,-.05f,e)*ss(.62f,.40f,e),under=bell((up+.42f)/.17f)*ss(-.20f,.02f,e)*ss(.60f,.36f,e);
        float line=bell((up-.02f+.12f*e)/.10f)*ss(-.42f,-.25f,e)*ss(.62f,.45f,e);
        V r=mix(blue,rgb(0xf7f3e6),sat(over+under)*ss(.05f,.25f,n.z));return mix(r,rgb(0x0c1430),.9f*line*ss(.0f,.2f,n.z))*(1+.06f*k);
    }
    void skull(){
        Scope local(g,head);
        g.patch(40,28,[&](float u,float v){float an=u*tau,b=(v-.5f)*pi;V n{sinf(an)*cosf(b),sinf(b),cosf(an)*cosf(b)};Vertex x(dome(n)-n*5.f,Paint(crownDye(n,0)*.84f,VELVET,.9f),Q{0,0,3,0});x.n.xyz=n;return x;},true);
        Dice d{8123};d();const int M=1300;
        for(int i=0;i<M;i++){
            float z=-1+2*(i+.5f)/M,an=i*2.39996323f,r=sqrtf(1-z*z);V n{r*cosf(an),r*sinf(an),z};float k=d.sym(),k2=d.sym(),k3=d.sym();if(n.y<-.94f)continue;
            V q=dome(n);float open=1;for(float s:{-1.f,1.f}){V e=eyeAt(s);if(q.z>10)open=std::min(open,ss(30.f,39.f,hypotf(q.x-e.x*1.08f,q.y-e.y)));}
            if(q.z>0)open=std::min(open,ss(17.f,27.f,hypotf(q.x/1.2f,q.y+21)));
            V away=unit(V{0,-.12f,1}),flow=unit(n*dot(n,away)-away);flow=unit(flow+V{0,-.40f,0}-n*dot(n,V{0,-.40f,0}));flow=unit(flow+cross(n,flow)*(.16f*k3));
            float size=mix(20.f,11.5f,ss(-.2f,.8f,n.z))*(1+.14f*k)*mix(.02f,1.f,open);V col=crownDye(n,k*.7f);
            vane(q-n*3.f,flow+n*(.09f+.05f*k2),n,size*1.7f,size*.5f,col*.86f,col*(1.12f+.06f*k3),.07f,.75f,4,4,.72f);
        }
        for(float s:{-1.f,1.f}){eye(s,eyeAt(s),33,unit(V{s*.46f,.02f,1}),rgb(0xe9e4d6)*.92f);brow_(s);}
        bill();crown();
    }
    void brow_(float s){ // the white skin over the eye does his eyebrow's work
        const auto& e=p.e;
        g.tube(18,8,[&](float u){float q=u*2-1;V at{s*(47+q*29),53+7*(1-q*q)+8*e.wide+4*e.arch*(1-q*q)*(s>0?1:.3f)+(q<0?-q*11*(e.inner-1.1f*e.knit):q*(7*e.outer-5))-4*e.squint,0};
            at.z=WZ*sqrtf(std::max(.05f,1-sq(at.x/WX)-sq(at.y/WY)))+5;return four(at,5.2f*sqrtf(std::max(.03f,1-q*q)));},Paint(rgb(0xfbf8ee),VELVET,.8f),Z,.7f);
    }
    void bill(){
        const auto& e=p.e;float open=sat(.9f*e.jaw+.25f*e.wide);const V hinge{0,-20,88};
        auto cone=[&](Frame f,float l,float w,float h,float hook,bool upper){Scope in(g,f);
            g.patch(28,16,[&](float u,float v){float an=u*tau,k=powf(1-v*.985f,.66f),x=sinf(an),y=cosf(an),ridge=upper?(y>0?1+.14f*powf(y,6.f):.16f):(y<0?1:.10f);
                V q{x*w*k,y*h*k*ridge-(upper?1.f:-.3f)*hook*v*v*v,-10+(l+10)*v};return Vertex(q,Paint(rgb(0xc4b79f)*mix(1.f,.62f,ss(.4f,1,v))*(upper?1:.86f),MATTE,.28f),Q{});},true);
            if(upper)for(float s:{-1.f,1.f})g.oval({s*w*.62f,h*.48f,l*.20f},{3.2f,3.4f,8},Paint(0x3a322a,MATTE,.6f),10,6);};
        Frame up;up.o={0,-12,90};up=up.turn(X,.10f-.08f*open);cone(up,78,24,21,16,true);
        Frame low;low.o=hinge;low=low.turn(X,.20f+.55f*open);cone(low,60,20,11,-2,false);
        g.oval(V{0,-20-5*open,92},{17,3+10*open,13},Paint(0x4a1420,MATTE,.6f),18,10);
        for(float s:{-1.f,1.f}){float lift=12*e.smile+4*e.cheek-10*e.frown;V p0{s*18,-19,103},p1{s*31,-21+.3f*lift-2*open,96},p2{s*41,-21+lift-5*open,85};
            g.curve({four(p0,3),four(p1,3.6f),four(p2,2.2f),four(p2+V{s*2,2,-4},.6f)},Paint(rgb(0xa99c86),MATTE,.34f),12,8,Y,.8f);}
    }
    void crown(){ // a fan of bare stems, each with a little blue paddle
        for(int k=0;k<15;k++){
            float f=k/7.f-1,an=f*.62f;V n=unit(V{.16f*f,.97f,-.16f});V o=dome(n)-n*4.f;
            float back=mix(.95f,.10f,raise)+.03f*sinf(t*2.1f+k*.7f);V d=unit(V{sinf(an),cosf(an)*cosf(back),-cosf(an)*sinf(back)});float l=118*(1-.10f*f*f);V tip=o+d*l;
            g.curve({four(o,2.2f),four(mix(o,tip,.5f)+n*3.f,1.5f),four(tip,1.4f)},Paint(rgb(0x1c2c6a),MATTE,.5f),8,6,Z);
            V face=unit(cross(cross(d,Z),d),Z);quilled(g,tip-d*8.f,d,face,36,13,.03f,6,6,[&](float q,float s){return mix(rgb(0x1238b8),rgb(0x25d0c4),ss(.2f,1.f,s+.2f*q*q));},.9f,.42f);
        }
    }
    void all(){trunk();wings();legs();train();skull();}
};

// ================================================================ the tiger
// Its coat is laid once, tuft by tuft, on a head built from ellipsoids run together; the face moves on top.
struct Tiger:Bird {
    struct Blob {V c,r;};
    struct Tuft {V at,n,flow;float l,w;V col;float k;};
    static constexpr float K=46;
    static float sdf(V q,const Blob* b,int n){float d=1e9f;for(int i=0;i<n;i++){V e=(q-b[i].c)/b[i].r,f=e/b[i].r;float k0=len(e),k1=len(f),s=k0<1e-4f?-std::min(b[i].r.x,b[i].r.y):k0*(k0-1)/std::max(k1,1e-6f);
        if(i==0)d=s;else{float h=sat(.5f+.5f*(d-s)/K);d=mix(d,s,h)-K*h*(1-h);}}return d;}
    static constexpr int SKULL=8;
    static const Blob* skullBlobs(){static const Blob b[SKULL]={{{0,24,-10},{262,226,226}},{{150,-72,46},{142,132,132}},{{-150,-72,46},{142,132,132}},{{0,-14,176},{70,86,112}},{{66,-88,196},{82,66,92}},{{-66,-88,196},{82,66,92}},{{0,-158,150},{80,56,84}},{{0,120,70},{170,100,140}}};return b;}
    static V press(V n){float a=20,b=620;const Blob* s=skullBlobs();for(int i=0;i<22;i++){float m=(a+b)/2;if(sdf(n*m,s,SKULL)<0)a=m;else b=m;}return n*((a+b)/2);}
    static V grade(V q){const Blob* s=skullBlobs();const float e=2;return unit(V{sdf(q+X*e,s,SKULL)-sdf(q-X*e,s,SKULL),sdf(q+Y*e,s,SKULL)-sdf(q-Y*e,s,SKULL),sdf(q+Z*e,s,SKULL)-sdf(q-Z*e,s,SKULL)});}
    static constexpr float EX=112,EY=42,ER=58;
    static V socket(float s){static const V e=[]{V q=press(unit(V{EX,EY,196}));return q-grade(q)*34.f;}();return {s*e.x,e.y,e.z};}
    static float bar(P q,P a,P b,float w){P d=b-a,e=q-a;float h=sat(simd_dot(e,d)/simd_dot(d,d));float r=simd_length(e-d*h);return ss(w,w*.45f,r+w*.9f*h*h*.6f);}         // a brush stroke, thinner towards b
    static V fur(V q,V n,float k){
        const P f{fabsf(q.x),q.y};const V orange=mix(rgb(0xdf6f1c),rgb(0xf0983e),sat(.5f+.6f*k+.0012f*q.y)),cream=rgb(0xfdf1dd);
        float white=0;
        white=std::max(white,ss(.55f,.95f,1-hypotf((f.x-62)/112,(q.y+104)/72)+.55f)*ss(90,160,q.z));      // the muzzle
        white=std::max(white,ss(-118,-160,q.y)*ss(-60,20,q.z));                                            // chin and throat
        white=std::max(white,ss(1.12f,.80f,hypotf((f.x-118)/84,(q.y-128)/36)));                            // over each eye
        white=std::max(white,ss(1.10f,.85f,hypotf((f.x-226)/88,(q.y+104)/74))*.96f);                       // the ruff
        white=std::max(white,.8f*ss(1.10f,.75f,hypotf((f.x-112)/80,(q.y+20)/28))*ss(60,120,q.z));          // under each eye
        V c=mix(orange,cream,sat(white));
        float ink=0;auto stroke=[&](float ax,float ay,float bx,float by,float w){ink=std::max(ink,bar(f,{ax,ay},{bx,by},w));};
        if(q.z>-70){
            stroke(16,150,30,238,11);stroke(46,172,116,206,13);stroke(40,206,92,250,12);stroke(52,140,100,164,10);stroke(0,118,14,150,9);
            stroke(150,190,232,150,14);stroke(170,142,246,96,14);stroke(188,84,262,36,14);
            stroke(204,18,282,-34,15);stroke(188,-46,276,-92,15);stroke(176,-104,248,-152,14);stroke(150,-150,196,-204,12);
            stroke(44,64,22,20,9);                                                                          // the inner corners
        }
        const float round=ss(-40,-110,q.z)*ss(.15f,.55f,.5f+.5f*sinf(q.z*.060f+.8f*sinf(q.x*.013f)+.5f));
        ink=std::max(ink,round);
        return mix(c,rgb(0x1a0f10),.94f*sat(ink))*(1+.10f*k);
    }
    static const vector<Tuft>& pelt(){
        static const vector<Tuft> all=[]{
            vector<Tuft> t;Dice d{60221};d();const int M=36000;
            for(int i=0;i<M;i++){
                float z=1-1.62f*(i+.5f)/M,an=i*2.39996323f,r=sqrtf(std::max(0.f,1-z*z));V n0{r*cosf(an),r*sinf(an),z};V q=press(n0),n=grade(q);float k=d.sym(),k2=d.sym(),k3=d.sym();
                bool bare=false;for(float s:{-1.f,1.f}){V e=socket(s);if(hypotf((q.x-e.x*1.03f)/1.10f,q.y-e.y)<ER*.84f&&q.z>e.z-30)bare=true;}
                if(hypotf(q.x/50,(q.y+30)/30)<1&&q.z>200)bare=true;if(bare)continue;
                // The nap runs up the nose and over the brow, out across the cheeks and down the chin.
                V from{0,-46,300},flow=unit(q-from);flow=unit(flow-n*dot(flow,n));flow=unit(flow+cross(n,flow)*(.22f*k3)+V{0,-.18f*ss(0,-120,q.y),0});
                float ruff=ss(170,250,fabsf(q.x))*ss(90,-40,q.y),muzzle=ss(130,210,q.z)*ss(10,-40,q.y);
                float l=mix(mix(40.f,92.f,ruff),19.f,muzzle)*(1+.25f*k)*mix(.66f,1.f,ss(60,160,hypotf(q.x,q.y+30)));
                t.push_back({q,n,flow,l,mix(5.4f,3.8f,muzzle)*(1+.2f*k2),fur(q,n,k),k2});
            }return t;}();
        return all;
    }
    void lay(V at,V n,V flow,float l,float w,V col,float k,float stand=.24f){ // one tuft
        V d=unit(flow+n*(stand+.10f*k)),side=unit(cross(n,d),X);n=cross(d,side);const float seed=.5f+.5f*k;
        g.patch(2,3,[&](float u,float v){float q=u*2-1,s=v;V p=at-n*4.f+d*(l*s)+side*(q*w*(1-.55f*s*s))-n*(l*.16f*s*s);Vertex x(p,Paint(mix(col*.80f,col*1.10f,s),VELVET,.9f),Q{q,l*s,8.f+.9f*s*.92f,seed});x.n.xyz=unit(n+side*(.35f*q));return x;});
    }
    struct Act {Frame head;float smile=.3f,brow=0,lick=0;V paw[2]{},elbow[2]{},shoulder[2]{};V grip[2]{};bool body=false,sits=false;V chest{};} a;
    Tiger(Mesh& m,const Pose& pose,float time,const Act& act):Bird(m,pose,SHERE,time,5.f),a(act){head=a.head;}
    void ear(float s){
        Frame f;f.o={s*182,206,-34};f=f.turn(Y,s*.34f).turn(Z,-s*.40f+.03f*sinf(t*2.6f+s));Scope in(g,f);
        auto shell=[&](float u,float v,float dz){float an=(u-.5f)*pi*1.24f,r=v;return V{sinf(an)*84*r,-18+cosf(an)*104*r+(1-r)*0,dz+26*(1-r*r)*(dz<0?-1:-1)};};
        g.patch(26,8,[&](float u,float v){Vertex x(shell(u,v,0),Paint(mix(rgb(0xd9a08a),rgb(0x3a1c18),ss(.75f,1,v)),VELVET,.9f),Q{0,0,3,0});x.n.xyz=Z;return x;});
        g.patch(26,8,[&](float u,float v){Vertex x(shell(u,v,-16),Paint(rgb(0x1a0f10),VELVET,.9f),Q{0,0,3,0});x.n.xyz=-Z;return x;},false,-1);
        Dice d{uint32_t(71+(s>0))};d();
        for(int i=0;i<1100;i++){float u=d(),v=.66f+.34f*d();V q=shell(u,v,0);V out=unit(V{q.x,q.y+18,0});float k=d.sym();lay(q+Z*4.f,unit(Z+out*.3f),out+Z*.15f,mix(18.f,30.f,d()),4.4f,mix(rgb(0xeb9440),rgb(0x1a0f10),ss(.88f,.97f,v))*(1+.1f*k),k,.12f);}
        for(int i=0;i<520;i++){float u=.10f+.80f*d(),v=.10f+.62f*d();V q=shell(u,v,0);float k=d.sym();lay(q+Z*5.f,Z,V{q.x*.007f+.25f*d.sym(),.9f,0},44+14*k,4.6f,mix(rgb(0xfdf0dc),rgb(0xe8a878),ss(.35f,.75f,v)*.6f)*(1+.08f*k),k,.10f);}
    }
    void face(){
        Scope local(g,head);const auto& e=p.e;
        g.patch(56,40,[&](float u,float v){float an=u*tau,b=(v-.5f)*pi;V n0{sinf(an)*cosf(b),sinf(b),cosf(an)*cosf(b)};V q=press(n0),n=grade(q);Vertex x(q-n*9.f,Paint(fur(q,n,0)*.62f,VELVET,.9f),Q{0,0,3,0});x.n.xyz=n;return x;},true);
        const float jaw=sat(e.jaw),puff=8*e.cheek+5*a.smile;
        for(const auto& f:pelt()){V q=f.at;float low=ss(-120,-165,q.y)*ss(60,120,q.z);q.y-=34*jaw*low;q+=f.n*(puff*bell((fabsf(q.x)-150)/60,(q.y+70)/60));lay(q,f.n,f.flow,f.l,f.w,f.col,f.k);}
        for(float s:{-1.f,1.f}){
            V at=socket(s),out=unit(V{s*.24f,.02f,1});
            eye(s,at,ER,out,mix(rgb(0xe8842c),rgb(0x7a3a16),.35f));
            // the kohl round it, drawn out to a tail at the nose
            Frame sock=Frame::look(at,out);
            g.tube(44,8,[&](float u){float an=u*tau;V n=unit(V{sinf(an)*.94f,cosf(an)*.80f,.60f});return four(sock.at(n*(ER+4)),1.4f+3.6f*sat(-s*sinf(an))*sat(-cosf(an)+.4f));},Paint(0x180d0e,VELVET,.7f),Z,.8f);
            // brow: a soft white ridge that moves
            for(int k=0;k<26;k++){float q=k/12.5f-1;V n0=unit(V{s*(118+q*58),118+12*(1-q*q)+26*a.brow*(s>0?1.f:.55f)+15*e.wide+(q<0?-q*16*(e.inner-e.knit):q*10*e.outer),190});V r=press(n0),n=grade(r);float w=sinf(k*4.7f);lay(r+n*5.f,n,V{s*(.55f+.5f*q),.75f-.35f*q,.1f},44+6*w,9,rgb(0xfffaf0)*(1+.05f*w),w,.40f);}
        }
        nose();mouth();for(float s:{-1.f,1.f}){ear(s);whiskers(s);}
    }
    static V on(float x,float y,float lift){V q=press(unit(V{x,y,265}));return q+grade(q)*lift;}
    void nose(){
        Paint wet(rgb(0xd4776e),MATTE,.30f);
        // a rounded triangle, broad at the top
        g.patch(30,18,[&](float u,float v){float an=u*tau,b=v*pi*.5f,x=sinf(an),y=cosf(an),r=sinf(b);float w=mix(24.f,50.f,ss(-1.f,.8f,y));V q=on(x*w*r*.92f,-34+y*25*r,0);return Vertex(q+V{0,0,26*powf(cosf(b),.6f)},wet,Q{});},true);
        for(float s:{-1.f,1.f}){Frame f=Frame::look(on(s*25,-40,17),unit(V{s*.6f,-.15f,.8f})).turn(Z,s*.6f);Scope in(g,f);g.oval({},{6.5f,11,5},Paint(0x3a1616,MATTE,.6f),14,9);}
    }
    void mouth(){
        const auto& e=p.e;const float jaw=sat(e.jaw),sm=a.smile;Paint ink(0x2a1214,MATTE,.6f);
        g.curve({four(on(0,-58,4),4.5f),four(on(0,-78,3),4),four(on(0,-98,3),4)},ink,10,8,X);
        if(jaw>.02f){V c0=on(0,-116-16*jaw,-6);g.oval(c0,{54,4+34*jaw,18},Paint(0x5a1a26,MATTE,.6f),24,14);g.oval(c0+V{0,-12*jaw,6},{34,2+16*jaw,14},Paint(0xd9747a,MATTE,.4f),20,12);}
        for(float s:{-1.f,1.f}){
            auto lip=[&](float u){float x=s*mix(0.f,122.f+16*sm,u),y=-98-26*sinf(pi*std::min(1.f,u*1.25f)*.80f)+u*u*(34+52*sm)-8*jaw*sinf(pi*u);return on(x,y,3);};
            g.tube(26,8,[&](float u){return four(lip(u),mix(4.6f,2.4f,u));},ink,Z);
            // one small milk-white tooth, just showing
            V t0=lip(.42f);g.curve({four(t0+V{0,3,1},6.5f),four(t0+V{0,-9,4},4.6f),four(t0+V{0,-19,3},.8f)},Paint(0xfffaf0,ENAMEL,.25f),8,9,Z);
            for(int k=0;k<9;k++){float x=s*(44+18.f*(k%3)+5*(k/3)),y=-74-15.f*(k/3)+3*(k%3);g.oval(on(x,y,9),{3.4f,3.4f,3},Paint(0x2a1613,MATTE,.7f),8,6);}
        }
        if(a.lick>0){V p0=on(0,-112,2),p1=on(26,-104+10*a.lick,14),p2=on(70*a.lick,-86+26*a.lick,20);g.curve({four(p0,20),four(p1,24*a.lick+1),four(p2,15*a.lick+1),four(p2+V{8,8,-4},2)},Paint(0xe0707c,MATTE,.35f),16,12,Z,.45f);}
    }
    void whiskers(float s){
        for(int k=0;k<8;k++){int r=k/3,c0=k%3;V o=on(s*(46+18.f*c0+5*r),-74-15.f*r+3*c0,8);float f=k/7.f,l=240+60*sinf(k*2.1f),drift=.02f*sinf(t*2.0f+k);
            V d=unit(V{s,.24f-.42f*f+drift,.10f+.05f*c0});g.curve({four(o,2.3f),four(o+d*(l*.45f)+V{0,10-8*f,14},1.6f),four(o+d*l+V{0,-26-14*f,-40},.35f)},Paint(0xfffdf4,MATTE,.4f),12,5);}
    }
    // ---- the paws: a limb of fur with rings of black, and a mitten with four toes
    void limb(int i){
        const float s=i?-1:1;V p0=a.shoulder[i],p1=a.elbow[i],p2=a.paw[i];auto trace=[&](float u){return spline(vector<Q>{four(p0,150),four(mix(p0,p1,.55f),138),four(p1,116),four(mix(p1,p2,.6f),98),four(p2,92)},u);};
        g.tube(22,20,[&](float u){Q q=trace(u);q.w-=8;return q;},Paint(rgb(0xe07a22)*.62f,VELVET,.9f),Z);
        Dice d{uint32_t(401+i*37)};d();
        for(int j=0;j<58;j++)for(int k=0;k<48;k++){
            float u=(j+.5f)/58;Q c0=trace(u);V ax=unit(V(trace(std::min(1.f,u+.03f)).xyz)-V(trace(std::max(0.f,u-.03f)).xyz)),x=unit(cross(ax,Y),X),y=cross(ax,x);float an=(k+.5f*(j&1)+.35f*d.sym())/48*tau,e=d.sym();V n=x*cosf(an)+y*sinf(an);
            float ring=ss(.38f,.66f,.5f+.5f*sinf(u*30+.7f*sinf(an*2+j*.05f)))*ss(.95f,.80f,u);V col=mix(mix(rgb(0xe0701e),rgb(0xf3a24a),.5f+.5f*e),rgb(0x1a0f10),.93f*ring);
            lay(V(c0.xyz)+n*c0.w,n,ax,48*(1+.2f*e),7.5f,col*(1+.08f*e),e,.20f);}
        // the mitten, its fingers laid over whatever it holds
        V into=unit(p2-p1),grip=unit(a.grip[i]-into*dot(a.grip[i],into),Z);Frame f;f.o=p2+into*62.f;f.z=into;f.y=-grip;f.x=cross(f.y,f.z);Scope in(g,f);
        auto pad=[&](V o,V r,int n,bool pale){g.oval(o,r-vec(7),Paint(rgb(pale?0xfbe6c8:0xe8842c)*.7f,VELVET,.9f),22,14);
            for(int q=0;q<n;q++){float z=1-2*(q+.5f)/n,an=q*2.39996323f,w=sqrtf(1-z*z),e=d.sym();V m{w*cosf(an),w*sinf(an),z};V nn=unit(m/r);V fl=unit(V{0,0,1}-nn*nn.z+V{0,.05f,0});lay(o+m*r,nn,fl,28*(1+.2f*e),8,mix(rgb(pale?0xfdeed6:0xf0963c),rgb(0xfffaf0),.3f*sat(e))*(1+.06f*e),e,.16f);}};
        pad(V{0,0,-6},V{104,72,96},520,false);
        for(int k=0;k<4;k++){float x=(k-1.5f)*48;pad(V{x,-6.f-4*fabsf(k-1.5f),84-10*fabsf(k-1.5f)},V{33,38,46},150,true);
            g.curve({four(V{x,8,122-9*fabsf(k-1.5f)},6),four(V{x,3,134-9*fabsf(k-1.5f)},4),four(V{x,-6,140-9*fabsf(k-1.5f)},1)},Paint(0x3a2622,MATTE,.3f),6,8,X);}
        (void)s;
    }
    void bib(V o,float w){ // a gingham napkin, tied round the neck
        Scope in(g,Frame{o});const V pink=rgb(0xf06f9c),cream=rgb(0xfff6ec);
        auto cloth=[&](float u,float v){float y=-v*w*1.02f,half=w*(.92f-.80f*v),x=(u*2-1)*half;return V{x,y+30*(1-sq(u*2-1))*(1-v)-22,40+110*sinf(pi*std::min(1.f,.25f+v*.62f))-sq(x/w)*170+10*sinf(x*.022f+1.2f)*v};};
        constexpr int C=14;
        for(int j=0;j<C;j++)for(int i=0;i<C;i++){int hue=(i&1)+(j&1);V col=hue==0?cream:hue==1?mix(cream,pink,.55f):pink;
            g.patch(3,3,[&](float u,float v){float U=(i+u)/C,W=(j+v)/C,e=.004f;V q=cloth(U,W),n=unit(cross(cloth(U+e,W)-cloth(U-e,W),cloth(U,W-e)-cloth(U,W+e)));Vertex x(q,Paint(col,VELVET,.85f),Q{q.x,q.y,3.2f,0});x.uv=Q{q.x*2,q.y*2,2,0};x.n.xyz=n.z<0?-n:n;return x;});}
        g.tube(50,10,[&](float u){float an=(u-.5f)*pi*1.25f;return four(V{sinf(an)*w*.98f,16+18*cosf(an*1.0f)-10,-60+cosf(an)*120},26+3*sinf(an*9));},Paint(mix(cream,pink,.65f),VELVET,.85f),Y,.8f);
    }
    void torso(){
        const V o=a.chest,r{400,560,330};g.oval(o,r-vec(12),Paint(rgb(0xe07a22)*.6f,VELVET,.9f),40,28);Dice d{5150};d();const int M=15000;
        for(int i=0;i<M;i++){float z=1-1.35f*(i+.5f)/M,an=i*2.39996323f,w=sqrtf(std::max(0.f,1-z*z)),e=d.sym();V m{w*cosf(an),w*sinf(an),z},n=unit(m/r);
            float white=ss(.62f,.40f,hypotf(m.x*1.1f,(m.y-.1f)*.55f))*ss(0,.4f,m.z),band=ss(.42f,.70f,.5f+.5f*sinf(m.y*15+1.4f*fabsf(m.x)*3+.5f*sinf(m.x*7)));V col=mix(mix(rgb(0xe0701e),rgb(0xf09a42),.5f+.5f*e),rgb(0x1a0f10),.93f*band*ss(.30f,.52f,fabsf(m.x)));col=mix(col,rgb(0xfdf1dd),white);
            V fl=unit(V{m.x*.25f,-1,0}-n*(-n.y));lay(o+m*r,n,fl,66*(1+.2f*e),8.5f,col*(1+.08f*e),e,.20f);}
    }
    void haunches(){ // sitting up like a cat: a round thigh each side and a long hind foot
        Dice d{6161};d();
        auto coat=[&](V o,V r,int M,bool pale,V fl0){g.oval(o,r-vec(10),Paint(rgb(pale?0xfbe6c8:0xe07a22)*.6f,VELVET,.9f),30,20);
            for(int i=0;i<M;i++){float z=1-2*(i+.5f)/M,an=i*2.39996323f,w=sqrtf(1-z*z),e=d.sym();V m{w*cosf(an),w*sinf(an),z},n=unit(m/r);float band=pale?0:ss(.42f,.70f,.5f+.5f*sinf(hypotf(m.x*1.1f,m.y-.9f)*11+.5f*sinf(m.x*6)));
                V col=pale?rgb(0xfdf1dd):mix(mix(rgb(0xe0701e),rgb(0xf09a42),.5f+.5f*e),rgb(0x1a0f10),.93f*band);V fl=unit(fl0-n*dot(fl0,n));lay(o+m*r,n,fl,(pale?34:60)*(1+.2f*e),8.f,col*(1+.08f*e),e,.20f);}};
        for(float s:{-1.f,1.f}){V o=a.chest+V{s*330,-430,70};coat(o,V{235,270,300},4600,false,V{s*.2f,-1,.3f});{V f=o+V{s*60,-205,270};coat(f,V{100,84,150},3000,true,V{s*.1f,-1,.12f}); // the foot, sole down, four toes to the front
                for(int k=0;k<4;k++)coat(f+V{(k-1.5f)*50,-12-5*fabsf(k-1.5f),130-12*fabsf(k-1.5f)},V{31,40,40},620,true,V{0,-1,.1f});}}
    }
    void all(bool napkin=true){if(a.body)torso();if(a.sits)haunches();face();if(napkin)bib(head.at({0,-205,20}),200);}
};

// ================================================================ the clearing
struct Clearing {
    static float hum(float x,float y){return sinf(x*3.1f+y*1.7f)*sinf(x*1.3f-y*2.9f);}
    static float floor(float x,float z){return 10*sinf(x*.0019f+.6f)*cosf(z*.0023f)+90*ss(1500,4200,hypotf(x*.8f,z));}
    // The air at the back: warm light low down through mint haze, deep teal overhead.
    void air(Mesh& g,V glow={0,1300,0},float dim=1)const{
        g.patch(48,40,[&](float u,float v){float x=(u-.5f)*30000,y=-3000+v*17000;float r=hypotf((x-glow.x*3)/8200,(y-glow.y*2.1f)/5200);
            V c=mix(V{.92f,.62f,.36f},mix(V{.080f,.270f,.235f},V{.007f,.045f,.072f},ss(.42f,1.20f,r)),ss(.0f,.62f,r));return Vertex(V{x,y,-9500},Paint(c*(.72f*dim),LAMP,.9f),Q{},Z);});
    }
    void ground(Mesh& g)const{
        g.patch(90,70,[&](float u,float v){float x=(u-.5f)*13000,z=mix(4600.f,-7600.f,v);float k=.5f+.5f*hum(x*.0012f,z*.0014f),bare=ss(1500,700,hypotf(x*.72f,z+120));
            return Vertex(V{x,floor(x,z),z},Paint(mix(mix(rgb(0x12321f),rgb(0x254a24),k),mix(rgb(0x5a3d22),rgb(0x7a5530),k),bare*.85f),VELVET,.95f),Q{x,z,1,0});});
    }
    struct Bare {float x,z,a,b;};
    void grass(Mesh& g,float t,uint32_t seed,int n,float x0,float x1,float z0,float z1,float tall,vector<Bare> bare,float light=1)const{
        Dice d{seed};d();
        const V low[3]={rgb(0x0f3f26),rgb(0x1a4a24),rgb(0x123f34)},high[3]={rgb(0x6fbf4a),rgb(0xb4cf56),rgb(0x3fae74)};
        for(int i=0;i<n;i++){
            float x=mix(x0,x1,d()),z=mix(z0,z1,d()),keep=1;const int c=int(d()*2.99f);const float an=d()*tau,sz=tall*(.45f+.75f*d()),w=tall*.030f*(.8f+.6f*d())+3,lean=.15f+.50f*d();
            for(auto& b:bare)keep=std::min(keep,ss(.85f,1.35f,sqrtf(sq((x-b.x)/b.a)+sq((z-b.z)/b.b))));
            const float size=sz*mix(.10f,1.f,keep),gust=.050f*sinf(x*.0013f-t*1.1f+z*.0007f)+.026f*sinf(x*.0033f-t*2.1f+an);
            V o{x,floor(x,z)-6,z},side{cosf(an),0,sinf(an)},way=unit(V{-sinf(an),0,cosf(an)}*lean+X*gust*3.f,X);const float bow=size*(lean*.60f+fabsf(gust));
            g.patch(1,4,[&](float u,float v){V at=o+Y*(size*(v-.18f*lean*v*v))+way*(bow*v*v)+side*((u-.5f)*w*(1-.94f*v*v));Vertex q(at,Paint(mix(low[c],high[c],v*v*.95f+.03f)*light,MATTE,.55f),Q{});q.n.xyz=unit(cross(side,Y+way*(v*lean*1.4f))*(dot(cross(side,Y),Z)<0?-1.f:1.f)+Y*.6f);return q;});
        }
    }
    // A broad leaf on a stem: from o along d, its face towards n; bend: how far the tip bows.
    void leaf(Mesh& g,V o,V d,V n,float l,float w,float bend,V col,float torn=0)const{
        d=unit(d);V side=unit(cross(n,d),X);n=cross(d,side);auto mid=[&](float s){return o+d*(l*(s-.10f*bend*s*s))-n*(l*.42f*bend*s*s);};
        g.tube(12,6,[&](float u){return four(mid(u)-n*3.f,mix(w*.060f,1.f,u));},Paint(col*1.25f,MATTE,.5f),X);
        for(float s:{-1.f,1.f})g.patch(10,34,[&](float u,float v){
            float half=w*powf(sinf(pi*powf(.03f+.96f*v,.78f)),.80f),q=u;V m=mid(v),t=unit(mid(v+.01f)-mid(v-.01f)),nn=cross(t,side);
            float vein=v*15-q*2.6f,rib=fabsf(vein-roundf(vein)),wave=.055f*sinf(v*17+s*2)*q*q;float cut=torn*ss(.10f,.0f,rib)*ss(.45f,1.f,q)*.10f;
            V at=m+side*(s*half*q*(1-cut))+nn*(half*(.30f*q-.22f*q*q+wave)-half*cut);
            V c=mix(col,col*1.45f+V{.03f,.05f,.0f},ss(.16f,.02f,rib)*.55f+ss(.10f,.0f,q)*.6f)*(1-.16f*q);
            Vertex x(at,Paint(c,VELVET,.5f),Q{q*half*2,v*l,2,0});return x;},false,-s);
    }
    void clump(Mesh& g,float t,V o,uint32_t seed,int n,float l,V col,float lean=.75f)const{ // a banana plant's worth of leaves
        Dice d{seed};d();for(int i=0;i<n;i++){float an=(i+.5f*d.sym())/n*tau,k=d(),sw=.03f*sinf(t*1.1f+i*1.9f+seed);V out{cosf(an),0,sinf(an)};V dir=unit(Y*(1.1f-.35f*k)+out*(lean*(.55f+.7f*k)+sw));V nn=unit(Y*.55f-out*.9f+Z*.5f);
            leaf(g,o+out*30.f,dir,nn,l*(.72f+.45f*d()),l*(.15f+.05f*d()),.55f+.5f*k,col*(.80f+.40f*d()),1);}
    }
    void frond(Mesh& g,float t,V o,V d,float l,V col,float bend=.8f)const{
        d=unit(d);V side=unit(cross(Z,d),X),n=cross(d,side);auto mid=[&](float s){return o+d*(l*s)-Y*(l*.42f*bend*s*s)+side*(l*.02f*sinf(t*1.3f+s*2));};
        g.tube(14,5,[&](float u){return four(mid(u),mix(6.f,1.2f,u));},Paint(col*.8f,MATTE,.5f),X);
        for(int k=0;k<22;k++)for(float s:{-1.f,1.f}){float u=.10f+.88f*k/22;V at=mid(u),tn=unit(mid(u+.02f)-at),sd=unit(cross(n,tn));float ll=l*.27f*sinf(pi*powf(u,.62f)*.97f)+10;
            quilled(g,at,sd*s+tn*.55f,n,ll,ll*.13f,.10f,2,4,[&](float,float v){return mix(col*.8f,col*1.5f,v);},.2f,.6f);}
    }
    void hibiscus(Mesh& g,V o,V face,float r,V col,float turn=0)const{
        Scope in(g,Frame::look(o,face).turn(Z,turn));
        for(int k=0;k<5;k++){float an=k/5.f*tau;V d{sinf(an),cosf(an),0},sd{cosf(an),-sinf(an),0};
            g.patch(10,12,[&](float u,float v){float q=u*2-1,half=r*.52f*powf(sinf(pi*(.08f+.80f*v)),.7f);V at=d*(r*v*(1+.03f*cosf(q*9)))+sd*(q*half)+Z*(r*(.55f*v-.52f*v*v+.05f*sinf(q*6+k)*v-.10f*q*q*v));V c=mix(rgb(0x8a1440),mix(col,col*1.25f+V{.05f,.04f,.05f},sat(v)),ss(.05f,.34f,v))*(1-.10f*bell(sinf(q*9)/.35f)*v);Vertex x(at,Paint(c,VELVET,.7f),Q{at.x*2,at.y*2,2,0});return x;},false,-1);}
        g.curve({four(V{0,0,r*.05f},r*.035f),four(V{0,-r*.06f,r*.45f},r*.028f),four(V{0,-r*.02f,r*.80f},r*.022f)},Paint(0xffd9a0,MATTE,.5f),10,7);
        for(int k=0;k<22;k++){float a2=k*2.4f,z=r*(.42f+.40f*k/22);g.oval(V{cosf(a2)*r*.075f,sinf(a2)*r*.075f-r*.03f,z},vec(r*.024f),Paint(0xffc247,MATTE,.6f),7,5);}
    }
    void trees(Mesh& g)const{ // trunks and hanging vines in the haze, each paler with distance
        const float x[]={-3300,-2050,2300,3500,-4700,4900,-900,1250},z[]={-3400,-5200,-4300,-3200,-4600,-5000,-7600,-7900},r[]={330,220,260,360,300,320,190,200};
        for(int i=0;i<8;i++){float far=ss(-3000,-8200,z[i]);V c=mix(rgb(0x0a2024),V{.12f,.27f,.23f},far*.80f);
            g.curve({four(V{x[i],-200,z[i]},r[i]*1.5f),four(V{x[i]+60*sinf(i*2.f),700,z[i]},r[i]),four(V{x[i]+160*sinf(i*1.3f),2600,z[i]},r[i]*.82f),four(V{x[i]+260*sinf(i*1.7f),7400,z[i]},r[i]*.75f)},Paint(c,VELVET,.95f),24,18,Z);}
        Dice d{808};d();for(int i=0;i<16;i++){float px=(d()-.5f)*9000,pz=-2600-3600*d(),l=600+1500*d();V a0{px,4600,pz},b0{px+300*d.sym(),4600-l,pz};g.curve({four(a0,14),four(mix(a0,b0,.6f)+V{40,0,0},12),four(b0,7)},Paint(mix(rgb(0x0f2e2a),V{.11f,.25f,.21f},ss(-2600,-6200,pz)*.7f),MATTE,.8f),14,6,Z);}
    }
    void motes(Mesh& g,float t,V mid={0,1300,300},V room={2100,1100,900})const{
        Dice d{313};d();for(int i=0;i<46;i++){float a1=d()*tau,b1=d()*tau;V o=mid+V{d.sym()*room.x,d.sym()*room.y,d.sym()*room.z}+V{60*sinf(t*.5f+a1),40*sinf(t*.7f+b1)+18*t,30*sinf(t*.4f+a1)};float r=3+4*d();
            g.patch(6,1,[&](float u,float v){float an=u*tau;return Vertex(o+V{sinf(an),cosf(an),0}*(r*v),Paint(V{1.4f,1.25f,.6f}*(.35f+.4f*sinf(t*2+b1)*sinf(t*2+b1)),LAMP,.3f),Q{},Z);},true,-1);}
    }
};

struct Jungle:Show {
    Score S{"ice-cream"};
    LectureArt art;
    Clearing C;
    // the cuts, keyed to the words (v2.ts cuts at the same places)
    static constexpr float LEAD=.10f,EYES=.20f,POUNCE=.28f;
    float peacock,tail,big,tiger,turn,out;
    float cutFan,cutEyes,cutShut;
    Part him,her;                                                               // the two actors: only their faces play
    Jungle():him(ADA,S,-1,3.f),her(ADA,S,-1,7.f){
        white=art.blank_();
        peacock=S.at("peacock",55);tail=S.at("tail",peacock);big=S.at("big",tail);tiger=S.at("tiger",tail);turn=S.at("turn",tiger);out=S.at("trained",turn)-LEAD;
        cutFan=tail-LEAD;cutEyes=tiger-EYES;cutShut=turn-POUNCE;
        him.place(-5,{0,0,0},0);her.place(-5,{0,0,0},0);
        him.at(peacock-3).face(SMUG).over(.1f);him.at(tail-.05f).face(BEAM).over(.25f);him.at(cutShut-.3f).face(SMUG).over(.05f);him.at(turn+.02f).face(SHOCK).over(.12f);
        her.at(peacock-3).face(CALM).over(.1f);her.at(tiger+.02f).face(HOPE).over(.22f);her.at(cutShut-.2f).face(DELIGHT).over(.1f);her.at(turn+.25f).face(BEAM).over(.25f);
    }
    float duration()const override{return out+1;}
    int cast()const override{return 6;}
    int scene(float t)const{return t<cutFan-1e-3f?0:t<cutEyes-1e-3f?1:t<cutShut-1e-3f?2:3;}
    int shot(float t)override{return t<peacock-LEAD-1e-3f?4:scene(t);}           // (4: before the line; so its frames start at a cut)

    // ---------------------------------------------------------------- the peacock's playing
    // The walk, along his own +z: each foot keeps its place on the ground until it is its turn, and his head holds still
    // while the body goes past under it, then darts ahead. STEP: how far a foot travels.
    static constexpr float STEP=330,PACE=.52f;
    float walked(float t)const{return (t-peacock)/PACE;}                        // in steps
    static float dart(float u,float a0,float b0){float i=floorf(u);return i+ss(a0,b0,u-i);}
    Peacock::Act strut(float t,V& at)const{
        Peacock::Act a;const float n=walked(t)+4;                               // steps since he set off
        const float body=n*STEP*.5f;at={0,0,body};
        for(int i:{0,1}){float m=(n+(i?1:0))*.5f,go=dart(m,.52f,.98f),u=m-floorf(m),lift=bump(.52f,.68f,.80f,.98f,u);
            a.foot[i]={i?-86.f:86.f,150*lift,go*STEP-(i?STEP*.5f:0)-body+STEP*.24f};a.curl[i]=ss(0,.7f,lift);}
        float hold=dart(n,.42f,.86f)*STEP*.5f-body;                             // the head's own clock
        a.nose={0,1548+10*sinf(n*pi*2-.6f),318+hold+STEP*.12f};
        a.bob=11*cosf(n*tau);a.roll=.028f*cosf(n*pi);a.crest=.62f+.12f*sinf(n*pi);
        return a;
    }
    Frame road(V at)const{ // where he walks in the clearing in the first shot
        const float yaw=aspect>1?1.02f:.62f;V w=V{sinf(yaw),0,cosf(yaw)};const float gone=at.z-4*STEP*.5f;
        Frame f;f.o=(aspect>1?V{250,0,60}:V{60,0,-60})+w*gone;f.o.y=C.floor(f.o.x,f.o.z);return f.turn(Y,yaw);
    }
    // the fan: up by "big", a breath past and back, then shut by the paws
    float fanAt(float t)const{float u=sat((t-(cutFan-.10f))/(big+.02f-(cutFan-.10f)));return settle(.16f+.84f*u,.045f)*mix(.30f,1.f,ss(0,.55f,u));}
    float shutAt(float t)const{return ss(turn-.06f,turn+.27f,t);}
    Peacock::Act stand(float t)const{
        Peacock::Act a;const float shut=shutAt(t);
        a.raise=ss(cutFan-.55f,cutFan+.24f,t);a.open=fanAt(t)*(1-shut)+.030f*shut;a.centre=shut*FOLDED;
        a.ripple=ss(big-.05f,big+.25f,t)*(1-ss(turn-.10f,turn,t));
        const float proud=ss(cutFan,big,t),duck=ss(turn+.02f,turn+.20f,t);
        a.nose={-22*duck,1562+34*proud-96*duck+4*sinf(t*2.3f),322+26*proud-66*duck};
        a.nod=-.10f*proud+.10f*duck;a.turn=.10f*sinf(t*1.3f)*(1-duck)+.18f*duck;a.tilt=-.10f*duck;a.crest=mix(.55f,1.f,duck);
        a.foot[0]={96,0,34};a.foot[1]={-96,0,-6};a.bob=-26*duck;return a;
    }
    static constexpr float FOLDED=.60f;                                         // how far to one side the shut fan is held
    Pose acting(const Part& who,float t,float gx,float gy,float blink)const{Pose p=who.pose(t);p.e.gazeX=gx;p.e.gazeY=gy;p.e.blink=std::max(blink,0.f);return p;}

    // ---------------------------------------------------------------- the tiger's playing
    static constexpr float BULK=1.5f;                                           // beside him it is a very big cat
    static Frame bulk(int s){Frame f;if(s==3){f.x*=BULK;f.y*=BULK;f.z*=BULK;}return f;}
    Tiger::Act cat(float t)const{
        Tiger::Act a;
        if(scene(t)==2){ // asleep among the leaves; then it isn't
            const float wake=ss(tiger-.03f,tiger+.16f,t);a.head.o={0,1000-10*(1-wake),0};a.head=a.head.turn(X,.07f*(1-wake)-.04f*wake).turn(Z,.05f*(1-wake)-.045f*wake);
            a.smile=.22f+.62f*ss(tiger+.20f,tiger+.50f,t);a.brow=ss(tiger+.10f,tiger+.34f,t);a.body=true;a.chest={0,180,-190};return a;
        }
        const float up=settle((t-(cutShut-.16f))/.34f,.05f),shut=shutAt(t);
        a.body=a.sits=true;V rise{mix(0.f,-330.f,shut),mix(1500.f,mix(2740.f,2200.f,shut),up),mix(-1160.f,-980.f,shut)};
        a.head.o=rise;a.head=a.head.turn(X,.18f-.10f*shut).turn(Y,.05f+.16f*shut).turn(Z,-.05f+.13f*shut+.012f*sinf(t*2.6f));
        a.chest=rise+V{30,-1080,-190};a.smile=.45f+.55f*ss(turn+.05f,turn+.35f,t);a.brow=.5f+.5f*shut;
        // The paws ride the fan's two edges in, then hold it like a bunch of flowers.
        const Peacock::Act f=stand(t);
        for(int i:{0,1}){const float s=i?-1:1,th=std::clamp(s*1.80f*mix(.055f,1.f,f.open)+f.centre,-2.3f,2.3f),reach=mix(1180.f,i?640.f:1060.f,shut);
            V d{sinf(th),cosf(th),-.08f},edge=V{0,815,-372}+d*reach;
            a.paw[i]=edge+V{s*mix(120.f,190.f,shut),0,mix(-60.f,60.f,shut)};a.shoulder[i]=a.chest+V{s*470,430,60};
            V m=mix(a.shoulder[i],a.paw[i],.52f);a.elbow[i]=m+V{s*mix(210.f,170.f,shut),mix(20.f,-190.f,shut),mix(-120.f,60.f,shut)};
            a.grip[i]=mix(V{-s*.6f,0,1},V{-s*.35f,0,1},shut);}
        a.head.o/=BULK;a.chest/=BULK;for(int i:{0,1}){a.paw[i]/=BULK;a.elbow[i]/=BULK;a.shoulder[i]/=BULK;}
        return a;
    }
    // ---------------------------------------------------------------- what is built
    void loose(Mesh& g,float t)const{ // feathers shaken out as the fan shuts, rocking down
        Pose none=him.pose(turn);Peacock::Act a;Peacock b(g,none,t,a);const float t0=turn+.10f;
        for(int i=0;i<9;i++){
            static constexpr float px[9]={-1.15f,1.12f,-.86f,.92f,-1.45f,1.38f,-.98f,.60f,1.62f},py[9]={.55f,-.30f,-.42f,.95f,.10f,.42f,1.25f,-.62f,-.05f};
            float s1=px[i],s2=py[i],age=std::max(0.f,t-t0-.012f*i),burst=1-expf(-age*5),size=age>0?1.f:.001f;
            V o{s1*1350*burst+90*sinf(age*2.6f+i),1450+s2*560*burst+220*burst-300*age,180+i*70.f};float an=s2*1.6f+.55f*sinf(age*2.9f+i*2);
            Frame f=Frame{o}.turn(Z,an).turn(X,.30f*sinf(age*2.2f+i)).turn(Y,.35f*sinf(age*1.9f+i*1.3f));const float l=430*size;Dice d{uint32_t(i*77+5)};d();
            auto mid=[&](float s){return f.at(V{l*.10f*sinf(pi*s*.9f),l*(s-.75f),l*.10f*s*s});};
            g.tube(10,5,[&](float u){return four(mid(u),2.6f*size*(1-.5f*u)+.01f);},Paint(0xcfd08a,MATTE,.5f),X);
            for(int k=0;k<22;k++)for(float s:{-1.f,1.f}){float u=.22f+.76f*k/22;V r=mid(u),up=unit(mid(u+.03f)-r);V way=unit(f.x*s+up*mix(.9f,2.0f,ss(.75f,1,u)));float ll=size*mix(26.f,84.f,ss(.2f,.75f,u))*(1+.12f*d.sym());V col=mix(rgb(0x2f8f4e),rgb(0xa8a83e),d());
                g.patch(1,3,[&](float x,float v){V at=r+way*(ll*v)+up*((x-.5f)*4.6f*size*(1-.7f*v)+ll*.14f*v*v);Vertex q(at,Paint(col*(.65f+.5f*v),MATTE,.45f),Q{});q.n.xyz=f.z;return q;});}
            Peacock::Reed e{mid(.88f),f.y,f.x,f.z};b.eyespot(e,62*size,0);
        }
    }
    void build(Mesh& g,int k,float t)override{
        const int s=scene(t);const bool W=aspect>1;
        if(k==0&&s!=2){
            V at{};Peacock::Act a=s==0?strut(t,at):stand(t);
            const float late=ss(turn+.06f,turn+.16f,t);
            float gx=s==0?(W?-.30f:-.18f):s==1?0:mix(0.f,.42f,late),gy=s==3?mix(-.05f,.34f,late):0,blink=s==0?bump(peacock+.30f,peacock+.36f,peacock+.40f,peacock+.48f,t):s==3?.80f*(1-ss(turn-.02f,turn+.08f,t)):.25f*ss(cutFan+.2f,big,t);
            Pose p=acting(him,t,gx,gy,blink);Scope in(g,s==0?road(at):Frame{V{0,C.floor(0,0),0}});
            if(s==0){a.turn=W?-.52f:-.34f;a.tilt=.05f;}                          // he makes sure we are looking
            Peacock b(g,p,t,a);b.all();
        }
        if(k==1&&s>=2){Tiger::Act a=cat(t);const float open=ss(tiger-.02f,tiger+.13f,t);
            Pose p=s==2?acting(her,t,.0f,mix(-.1f,.12f,open),1-open):acting(her,t,mix(.05f,.10f,shutAt(t)),mix(-.34f,-.10f,shutAt(t)),bump(turn+.42f,turn+.48f,turn+.52f,turn+.60f,t));
            Scope in(g,bulk(s));Tiger c_(g,p,t,a);c_.all();}
        if((k==2||k==3)&&s==3){Tiger::Act a=cat(t);Pose p=her.pose(t);Scope in(g,bulk(s));Tiger c_(g,p,t,a);c_.limb(k-2);}
        if(k==4){
            const float now=s==2?t-tiger:0;C.air(g,s==2?V{0,700,0}:V{0,1100,0},s==2?.80f:1.f);
            if(s!=2){C.ground(g);C.trees(g);
                C.clump(g,t,{-2450,0,-1900},11,9,2300,rgb(0x1f7a44));C.clump(g,t,{2500,0,-2100},12,9,2500,rgb(0x2a8a4a));C.clump(g,t,{-900,0,-3300},14,8,2100,rgb(0x3f9a58),.6f);C.clump(g,t,{1100,0,-3500},15,8,2200,rgb(0x46a05c),.6f);
                for(int i=0;i<7;i++){float x=(i-3)*760.f;C.frond(g,t,{x+140*sinf(i*3.f),30,-1750-90.f*(i&1)},{.5f*sinf(i*2.2f),1,.35f},900,rgb(0x3f9a3a));}
                const float hx[]={-1750,-1450,1700,2050,-2150,1450},hy[]={620,330,560,860,900,300},hz[]={-1250,-1050,-1300,-1450,-1500,-1000};for(int i=0;i<6;i++)C.hibiscus(g,{hx[i],hy[i],hz[i]},unit(V{-hx[i]*.0003f,.25f,1}),150-12.f*(i%3),i&1?rgb(0xff8fb4):rgb(0xf2487e),i*1.1f);
                C.motes(g,t);
            }else{ // the tiger's hiding place: leaves close on both sides, that part as it looks up
                const float part=ss(-.05f,.30f,now),w=W?1.f:.70f;
                for(float q:{-1.f,1.f}){
                    C.leaf(g,{q*(760*w+70*part),330,150},{-q*(.42f-.10f*part),1,.05f},{q*.25f,0,1},1080,190,.35f,rgb(0x2a8a48));
                    C.leaf(g,{q*(960*w+60*part),420,260},{-q*(.20f-.06f*part),1,.1f},{q*.4f,.1f,1},1200,230,.45f,rgb(0x1b6a3a));
                    C.leaf(g,{q*(520*w+40*part),180,320},{q*(.55f+.20f*part),1,.1f},{-q*.2f,.1f,1},700,150,.6f,rgb(0x3a9c4c));
                    C.leaf(g,{q*(1150*w),1700,-260},{-q*.62f,-.50f,.2f},{q*.1f,.5f,.8f},900,200,.4f,rgb(0x35905a));
                    for(int i=0;i<3;i++)C.frond(g,t,{q*(430+230.f*i)*w,250,-330-70.f*i},{q*(.30f+.2f*i),1,-.1f},1150,rgb(0x2f8a48),.7f);
                }
                for(int i=0;i<9;i++){float x=(i-4)*420.f;C.leaf(g,{x,200,-900-120.f*(i%3)},{.25f*sinf(i*2.1f),1,0},{0,.1f,1},1900,240,.35f,mix(rgb(0x1f6a3c),V{.12f,.32f,.18f},.35f+.1f*(i%3)));}
                C.hibiscus(g,{-620*w,560,360},unit(V{.3f,.2f,1}),130,rgb(0xf2487e),.4f);C.hibiscus(g,{700*w,470,340},unit(V{-.3f,.25f,1}),112,rgb(0xff8fb4),1.7f);
            }
        }
        if(k==5){
            if(s==2)return;
            vector<Clearing::Bare> bare{{0,-60,1500,950}};
            C.grass(g,t,51,5200,-4200,4200,-1000,-3600,760,{{0,-600,900,500}});
            C.grass(g,t,52,5200,-3000,3000,1500,-1200,120,{{0,-80,900,560}});
            // dark blades across the foot of the frame, where the words lie
            if(W)C.grass(g,t,53,900,-2300,2300,1500,2100,330,{},.40f);else{C.grass(g,t,53,2600,-1700,1700,1100,3300,300,{},.62f);C.grass(g,t,54,900,-1500,1500,2300,3300,520,{},.34f);}
            if(s==3)loose(g,t);
        }
    }
    Lens lens(float t)override{
        Lens l;const bool W=aspect>1;const int s=scene(t);auto ease=[&](float a,float b){return smooth(sat((t-a)/(b-a)));};
        if(s==0){const float e=ease(peacock-LEAD,cutFan);V at=W?V{-130,900,0}:V{30,900,0};l.target=at;l.eye=at+(W?V{420,820,6400}:V{260,900,6800});l.width=W?3650:2050;l.width*=mix(1.03f,1.f,e);l.focus=6350;l.aperture=26;}
        if(s==1){const float e=ease(cutFan,cutEyes);l.target=W?V{0,mix(1330.f,1420.f,e),-150}:V{0,mix(1420.f,1560.f,e),-150};l.eye=l.target+V{120,-140,7400};l.width=W?mix(3500.f,4300.f,e):mix(2350.f,2950.f,e);l.focus=7250;l.aperture=26;}
        if(s==2){l.target=W?V{0,930,0}:V{0,900,0};l.eye=l.target+V{60,-10,4200};l.width=(W?1960:1010)*mix(1.f,.965f,ease(cutEyes,cutShut));l.focus=3960;l.aperture=20;}
        if(s==3){l.target=W?V{40,1790,-300}:V{0,1700,-300};l.eye=l.target+V{120,-260,8200};l.width=W?4750:2800;l.focus=8100;l.aperture=22;}
        return l;
    }
    Light light(float t,const Lens&)override{
        Rig r;const int s=scene(t);
        if(s==2){r.follow({-1500,2700,3000},{0,1000,120},620,V{2.35f,2.0f,1.42f}*(.72f+.28f*ss(tiger-.05f,tiger+.2f,t)),.05f,.12f,1500);r.light.skyRGB={.15f,.22f,.19f};r.light.rim=unit(V{.5f,.6f,-.8f});r.light.rimRGB={1.7f,1.9f,.9f};}
        else{r.follow({-3600,5200,4600},{0,900,-200},2300,V{2.45f,2.1f,1.45f},.08f,.16f,3600);r.light.skyRGB={.15f,.22f,.20f};r.light.rim=unit(V{.45f,.55f,-.85f});r.light.rimRGB={1.7f,1.7f,.8f};
            r.spot({2600,5200,-4200},{0,900,-300},22,14,V{1.5f,1.5f,.7f},9000,.10f,.35f);}
        r.light.exposure=.80f;r.air(.00003f,t);return r.light;
    }
};
} // namespace jf::numbers
