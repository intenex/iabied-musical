#pragma once
// No. 06's world: a moonlit hill of real grass, nests of river stones that glow when they feel right, the painted sky and the
// little worlds hung in it, the captains' ships, a greenhouse on Earth, a home in a nest, a harbour. Millimetres; +z is towards us.
#include "nest-art.hpp"
#include "plush.hpp"

namespace jf::numbers {
struct Hull {unsigned plank,trim,sail;bool grown=false;};                     // grown: the ship nobody sails (Earth's own)
const Hull GALLEON{0x9a5f38,0xd9a94e,0xffffff},TEACUP{0x3f7f86,0xe9d8b4,0xffe2d2},PLUM{0x6a4a78,0xd9a94e,0xe2e8ff},GROWN{0x0c1734,0x3d7bff,0x3d7bff,true};

struct NestSets {
    NestArt art;
    Score S{"correct-nest"};
    float t0(const string& w,float from=0)const{return S.at(w,from);}
    static float hum(float x,float y){return sinf(x*3.1f+y*1.7f)*sinf(x*1.3f-y*2.9f);}
    static V cherenkov(float k=1){return V{.24f,.48f,1.0f}*k;}
    static V ember(float k=1){return V{1.f,.52f,.16f}*k;}

    // ================================================================ the hill
    // Flat in front, a bank to lie back on, and beyond the crest the land drops away.
    static float ground(float x,float z){
        float h=13*sinf(x*.0017f+.8f)*cosf(z*.0021f)+8*sinf(x*.0049f+z*.0031f)+430*expf(-sq((z+1250)/640))*(1-.22f*sq(x/4200));
        if(z<-1250)h-=1700*sq((z+1250)/2600);
        return h-900*ss(2600,6200,fabsf(x));
    }
    struct Bare {float x,z,a,b;};                                             // an ellipse of short grass: round a nest, under feet
    void meadow(Mesh& g,float t,const vector<Bare>& bare={},float wind=1,float near_=1500,float moss=1,float foot=-1e4f)const{ // moss: how light the ground is between the blades. foot: grow it on to here, nearer than near_, where the picture's lower edge falls
        g.patch(110,64,[&](float u,float v){float x=(u-.5f)*12000,z=mix(std::max(near_,foot)+500,-4600.f,v);float k=.5f+.5f*hum(x*.0011f,z*.0013f);return Vertex(V{x,ground(x,z)-6,z},Paint(mix(rgb(0x0f2622),rgb(0x1c3f35),k)*moss,VELVET,.95f),Q{x,z,1,0});});
        auto cropped=[&](float x,float z){float k=1;for(auto& b:bare)k=std::min(k,ss(.80f,1.22f,sqrtf(sq((x-b.x)/b.a)+sq((z-b.z)/b.b))));return mix(.20f,1.f,k);};
        const float x0=-4300,x1=4300;
        const V low[3]={rgb(0x1b4138),rgb(0x23493a),rgb(0x1c3a44)},high[3]={rgb(0x7fb592),rgb(0x9cc08e),rgb(0x6aa3a0)};
        auto plant=[&](float z0,float z1,uint32_t seed){
        Dice d{seed};d();constexpr int NX=230;const int NZ=int(126*(z0-z1)/4000);
        for(int j=0;j<NZ;j++)for(int i=0;i<NX;i++){
            const float x=mix(x0,x1,(i+d())/NX),z=mix(z0,z1,(j+d())/NZ);const int c=int(d()*2.99f);const float a=d()*tau,size=(64+74*d()*d()+22*d())*cropped(x,z),w=5.2f+3.6f*d(),lean=.20f+.55f*d();
            const float gust=wind*(.055f*sinf(x*.0011f-t*.85f+z*.0006f)+.030f*sinf(x*.0031f-t*1.7f+a));
            V o{x,ground(x,z)-5,z},side{cosf(a),0,sinf(a)},way=unit(V{-sinf(a),0,cosf(a)}*lean+X*gust*3.f,X);const float bow=size*(lean*.62f+fabsf(gust));
            g.patch(1,3,[&](float u,float v){
                V at=o+Y*(size*(v-.16f*lean*v*v))+way*(bow*v*v)+side*((u-.5f)*w*(1-.93f*v*v));
                Vertex q(at,Paint(mix(low[c],high[c],v*v*.92f+.04f),MATTE,.62f),Q{});q.n.xyz=unit(cross(side,Y+way*(v*lean*1.4f))*(dot(cross(side,Y),Z)<0?-1.f:1.f)+Y*.75f);return q;});
        }};
        plant(near_,-2500,90210);if(foot>near_)plant(foot,near_,90211);
    }
    // Moon daisies, shut or open, here and there.
    void daisies(Mesh& g,float t,uint32_t seed=5,int n=54)const{
        Dice d{seed*131+7};d();
        for(int i=0;i<n;i++){
            float x=(d()-.5f)*6200,z=mix(1100.f,-1100.f,d()),h=70+80*d(),r=11+7*d(),a=d()*tau;if(fabsf(x)<900&&z>-300&&z<900)x+=x<0?-1100:1100;
            V o{x,ground(x,z)-4,z},top=o+V{10*sinf(a)+4*sinf(t*1.1f+i),h,10*cosf(a)};g.curve({four(o,2.4f),four(mix(o,top,.5f)+X*3.f,2.0f),four(top,1.6f)},Paint(0x3f6a4a,MATTE,.7f),6,5);
            Frame f=Frame::look(top,unit(V{.35f*sinf(a),.55f,1}));Scope s(g,f);
            for(int k=0;k<9;k++){float b=k/9.f*tau;V q{cosf(b),sinf(b),0};g.patch(2,3,[&](float u,float v){V e=q*(r*(.18f+.95f*v))+cross(Z,q)*((u-.5f)*r*.42f*sinf(pi*(.18f+.70f*v)))+Z*(r*.26f*v*(1-.6f*v));Vertex p(e,Paint(0xe9eefc,MATTE,.7f),Q{0,0,-4,.10f});p.n.xyz=Z;return p;});}
            g.oval({0,0,2},{r*.30f,r*.30f,r*.20f},Paint(0xe8b04a,MATTE,.8f),8,6);
        }
    }
    static void spark(Mesh& g,V o,float r,V rgb_,int n=6){g.patch(n,1,[&](float u,float v){float a=u*tau;return Vertex(o+V{sinf(a),cosf(a),0}*(r*v),Paint(rgb_,LAMP,.3f),Q{},Z);},true,-1);}
    void fireflies(Mesh& g,float t,int n=30,V mid={0,520,-300},V room={2600,520,900})const{
        Dice d{77};d();for(int i=0;i<n;i++){float a=d()*tau,b=d()*tau,c=d()*tau;V o=mid+V{(2*d()-1)*room.x,(2*d()-1)*room.y,(2*d()-1)*room.z}+V{120*sinf(t*.31f+a),60*sinf(t*.43f+b),90*sinf(t*.27f+c)};float k=powf(.5f+.5f*sinf(t*(1.1f+.5f*sinf(a))+b),3.f);spark(g,o,5.f,V{1.5f,1.25f,.45f}*(.05f+1.5f*k));}
    }
    // ================================================================ the sky
    // turn: which way we look (0: over the hill). lift: raises the pale horizon. dim: how bright the painting is.
    void heavens(Mesh& g,float t,float turn=0,float lift=-1500,float dim=.60f,bool moons=true,float yellow=.8f,float across=0,float size=1)const{ // across: moves the moons clear of a title
        Scope s(g,Frame{}.turn(Y,turn));const auto& q=art.pieces[art.sky];const float W=40000*size,H=23500*size,Z0=-26000;
        g.patch(24,14,[&](float u,float v){return Vertex(V{(u-.5f)*W,lift+v*H,Z0},Paint(V{1,1,1},DISPLAY,.9f),Q{(q.x+3+u*(q.w-6))/art.PAGE,(q.y+3+v*(q.h-6))/art.PAGE,float(q.layer),dim},Z);});
        Dice d{1306};d();
        for(int i=0;i<620;i++){float x=(d()-.5f)*W*.96f,y=lift+1200+d()*(H-1400),b=d(),r=8+22*b*b*b*b+5*d(),k=d();V c=k<.6f?V{1,.97f,.90f}:k<.85f?V{.75f,.86f,1.1f}:V{1.1f,.84f,.66f};spark(g,{x,y,Z0+250},r,c*(.55f+1.5f*b*b)*(.86f+.14f*sinf(t*(1.2f+2*k)+i)));}
        // one small yellow star, a little apart from the others
        {V o{4300,lift+6300,Z0+320};const float k=yellow*(1+.12f*sinf(t*1.7f));spark(g,o,34,V{2.3f,1.65f,.55f}*k,18);for(int i=0;i<4;i++){float a=i*pi/2;V e{sinf(a),cosf(a),0},n{e.y,-e.x,0};g.patch(1,1,[&](float u,float v){return Vertex(o+e*(v*150)+n*((u-.5f)*16*(1-v))+Z*6.f,Paint(V{1.5f,1.0f,.36f}*(k*(1-.92f*v)),LAMP,.3f),Q{},Z);});}}
        if(moons)for(int m:{0,1}){const float r=m?250:640;V o=(m?V{-3900,lift+7500,Z0+900}:V{-5700,lift+5900,Z0+1400})+X*across;
            g.patch(56,36,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};float lit=ss(-.25f,.75f,dot(n,unit(V{.55f,.35f,.72f}))),pock=.5f+.5f*hum(n.x*2.3f+m,n.y*2.6f+.4f)+.35f*hum(n.x*6.1f,n.y*5.3f+n.z*3);V c=mix(V{.86f,.90f,1.05f},V{.62f,.68f,.88f},sat(pock))*(m?V{1.0f,.86f,.80f}:V{1,1,1});return Vertex(o+n*r,Paint(c*(.05f+1.25f*lit),LAMP,.5f),Q{},n);},true);}
    }
    // Hills beyond the hill, with a nest alight on some of them.
    void beyond(Mesh& g,float t,float light_=1,float turn=0)const{
        Scope s(g,Frame{}.turn(Y,turn));const unsigned tone[3]={0x1b3646,0x213f5c,0x2f5273};
        for(int k=0;k<3;k++){const float z=-6800-4600.f*k,top=120+520.f*k,a=1.f+k*2.3f;auto crest=[&](float x){return top+260*(1+.5f*k)*sinf(x*.00034f+a)+130*sinf(x*.00083f+a*2)+12*hum(x*.01f,a);};
            g.patch(140,3,[&](float u,float v){float x=(u-.5f)*(22000+7000*k);return Vertex(V{x,mix(-5200.f,crest(x),v),z+(1-v)*900},Paint(mix(rgb(tone[k])*.55f,rgb(tone[k]),v),MATTE,.95f),Q{},unit(V{0,.7f,.7f}));});
            Dice d{uint32_t(k*97+13)};d();for(int i=0;i<9;i++){float x=(d()-.5f)*(15000+4000*k);spark(g,{x,crest(x)-40-d()*130,z+260},17+4*k,V{2.0f,1.0f,.30f}*(light_*(.75f+.25f*sinf(t*1.3f+i*2))),8);}
        }
    }

    // ================================================================ nests
    static void stone(Mesh& g,V o,float r,int seed,float hot,float squash=.74f){
        Dice d{uint32_t(seed*2749+17)};d();const float a0=d()*tau,b0=d()*tau;const unsigned tone[6]={0x8d939c,0x767f8c,0x9a968c,0x6e7480,0xa7a79f,0x848a86};V col=rgb(tone[int(d()*5.99f)])*(.86f+.26f*d());
        Frame f=Frame{o}.turn(Y,a0).turn(X,.22f*(d()-.5f)).turn(Z,.22f*(d()-.5f));Scope s(g,f);V R{r*(1.02f+.12f*d()),r*squash,r*(.92f+.10f*d())};const float q0=d()*90;
        g.patch(22,14,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};float bump_=1+.045f*hum(n.x*1.1f+b0,n.y+n.z*.9f+a0);V q=n*R*bump_;return Vertex(q,Paint(col*(1-.62f*sat(hot)),MATTE,.44f),Q{q.x+q0,q.y+q.z*.7f+q0,-3,hot},unit(n/R));},true);
    }
    // Where stone i of n lies. Up to seven make a ring; more make a heap.
    static float stoneR(int n,float R){return n<=7?R*.31f:std::min(R*.31f,R*.86f/sqrtf(n*.80f));}
    static V seat(int i,int n,float R){
        const float r=stoneR(n,R);if(n==1)return {0,r*.6f,0};
        if(n<=7){const int ring=n==6?6:n==7?6:n;if(i>=ring)return {0,r*.95f,0};float a=i*tau/ring+.4f,far=n==2?r*1.05f:n==3?r*1.18f:n==4?r*1.42f:R*.62f;return {far*sinf(a),r*.62f,far*cosf(a)};}
        const float u=(i+.5f)/n,far=(R-r*.8f)*sqrtf(u),a=i*2.39996323f;return {far*sinf(a),r*.6f+r*1.05f*sqrtf(n/9.f)*(1-u),far*cosf(a)};
    }
    void twigs(Mesh& g,V o,float R,uint32_t seed,int n=74,float high=.34f)const{
        n=n*8/5;Dice d{seed*389+3};d();const unsigned bark[4]={0x6f4e34,0x87654a,0x59402e,0x9a7a56};
        g.patch(40,8,[&](float u,float v){float a=u*tau,b=v*pi;float q=R*1.02f+R*.14f*cosf(b);return Vertex(o+V{q*sinf(a),R*high*.70f*sinf(b),q*cosf(a)},Paint(0x4a3424,MATTE,.95f),Q{});},true,-1); // the mud between the twigs
        g.patch(32,2,[&](float u,float v){float a=u*tau;return Vertex(o+V{v*R*.9f*sinf(a),R*.05f,v*R*.9f*cosf(a)},Paint(0x4a3526,MATTE,.95f),Q{},Y);},true,-1);
        {Dice k{seed*71+9};k();for(int i=0;i<n/3;i++){const float a=k()*tau,e=R*.92f*sqrtf(k()),b=a+pi*(.6f+.8f*k());V p{e*sinf(a),R*(.055f+.03f*k()),e*cosf(a)},q{R*.86f*sinf(b),R*(.06f+.05f*k()),R*.86f*cosf(b)};g.curve({four(o+p,R*.011f),four(o+mix(p,q,.5f)+Y*(R*.03f),R*.014f),four(o+q,R*.009f)},Paint(rgb(bark[i&3])*(.6f+.3f*k()),MATTE,.9f),6,5);}}
        for(int i=0;i<n;i++){
            float a=d()*tau,sweep=(.55f+.65f*d())*(d()<.5f?-1.f:1.f),layer=d(),b=mix(.05f,pi*.98f,layer),r0=R*(1.02f+.21f*cosf(b)+.05f*d.sym()),h=R*high*sinf(b)*(.95f+.20f*d()),out_=.10f+.16f*d(),up=.10f*d.sym(),w=R*(.013f+.012f*d());
            vector<Q> c;for(int k=0;k<5;k++){float u=k/4.f-.5f,q=a+u*sweep,kick=k==4?out_*(d()<.6f?1.f:0.f):0;c.push_back(four(o+V{(r0+R*kick)*sinf(q),h+R*(up*u+kick*.35f),(r0+R*kick)*cosf(q)},w*(k==0||k==4?.55f:1.f)));}
            g.curve(c,Paint(rgb(bark[i&3])*(.85f+.3f*d()),MATTE,.85f),10,6);
        }
    }
    // laid: how many stones are in, the last one still coming down. hot: 0 grey, 1 it feels right.
    void nest(Mesh& g,V o,float R,int n,float hot,uint32_t seed,float laid=1e3f,int sticks=74,float t=0)const{
        twigs(g,o,R,seed,sticks);
        for(int i=0;i<n;i++){float in=sat(laid-i);V q=seat(i,n,R);q.y+=(1-in)*(1-in)*R*3.2f;stone(g,o+q+Y*(R*.05f),stoneR(n,R)*(in>0?1.f:.001f),i+seed*31,hot*(.94f+.10f*sinf(t*2.1f+i*1.9f)));}
    }

    // A nest on the hillside: it leans with the slope. Level, its front edge hangs in the air and shows its dark underside.
    void bedded(Mesh& g,float x,float z,float R,int n,float hot,uint32_t seed,int sticks,float t)const{
        const float rise=(ground(x,z+R)-ground(x,z-R))/(2*R),roll=(ground(x+R,z)-ground(x-R,z))/(2*R);
        Scope s(g,Frame{{x,ground(x,z)-R*.04f,z}}.turn(X,-.8f*atanf(rise)).turn(Z,.8f*atanf(roll)));nest(g,{},R,n,hot,seed,1e3f,sticks,t);
    }

    // ================================================================ words on labels
    // On a string from above. `at` is the middle of its foot; `in` lowers it.
    void tag(Mesh& g,int which,V at,float mm,float in,float t,float lean=0,float seed=0)const{
        const auto& q=art.pieces[which];V hole=at+Y*(q.h-46.f)*mm;Frame f=Frame{hole+Y*((1-in)*2600)}.turn(Z,lean+.022f*sinf(t*1.25f+seed*2)+.10f*(1-in)).turn(Y,.05f*sinf(t*.83f+seed));
        g.rod(f.o,f.o+Y*3200,2.2f,Paint(0xd8c8a0,CLOTH,.9f),6);f.o=f.at({0,-(q.h-46.f)*mm,0});art.flat(g,which,f,mm,5);
    }
    void slate(Mesh& g,Frame f,float mm=.62f)const{ // f: middle of its foot
        Scope s(g,f);const auto& q=art.pieces[art.answer];const float w=q.w*mm,h=q.h*mm;Craft c(g);c.box({0,h*.5f,-5},{w+10,h+10,8},2,c.honey); // plain wood behind
        art.flat(g,art.answer,Frame{{0,0,3}},mm,8);for(int k:{-1,1}){c.box({k*(w*.5f+9),h*.5f,0},{22,h+40,24},5,c.honey);c.box({0,h*.5f+k*(h*.5f+9),0},{w+40,22,24},5,c.honey);}
    }
    void lantern(Mesh& g,V o,float r,float k,V hue={1.f,.62f,.24f})const{
        Craft c(g);g.patch(28,16,[&](float u,float v){float a=u*tau,b=(v-.5f)*2.6f,q=r*(cosf(b)*(1+.035f*cosf(v*44)));return Vertex(o+V{q*sinf(a),r*1.12f*sinf(b),q*cosf(a)},Paint(hue,MATTE,.8f),Q{0,0,-4,k*(1.15f-.5f*fabsf(2*v-1))});},true);
        for(int s:{-1,1})c.cylinder(o+Y*(s*r*1.06f-6),r*.32f,12,Paint(0x3a2a20,WOOD,.6f),18,2);g.tube(16,6,[&](float u){float a=u*pi;return four(o+V{r*.5f*cosf(a),r*1.15f+r*.55f*sinf(a),0},2.4f);},Paint(0x2a2420,STEEL,.4f),Z);
    }

    // ================================================================ little worlds
    void ball(Mesh& g,V o,float r,V a,V b,uint32_t seed,float turn=0,float shine=.0f)const{
        g.patch(56,36,[&](float u,float v){float q=u*tau,w=(v-.5f)*pi;V n{sinf(q)*cosf(w),sinf(w),cosf(q)*cosf(w)};V m=Frame{}.turn(Y,turn).dir(n);float k=.5f+.5f*hum(m.x*1.7f+seed,m.y*2.1f+m.z*1.3f)+.2f*hum(m.x*5+seed,m.z*6);return Vertex(o+n*(r*(1+.018f*k)),Paint(mix(a,b,ss(.35f,.65f,k)),VELVET,.9f),shine>0?Q{0,0,3,0}:Q{q*r,w*r,1,0},n);},true);
    }
    void globe(Mesh& g,V o,float r,float turn,float lights=1)const{ // Earth, in felt
        const auto& q=art.pieces[art.earth];
        g.patch(72,44,[&](float u,float v){float a=(u-.5f)*tau+turn,w=(v-.5f)*pi;V n{sinf(a)*cosf(w),sinf(w),cosf(a)*cosf(w)};return Vertex(o+n*r,Paint(V{1,1,1},PRINT,.8f),art.uv(q,P{2+u*(q.w-4.f),2+v*(q.h-4.f)}),n);},true);
        const float at[14][2]={{-74,40},{-118,34},{-0,51},{3,48},{37,55},{31,30},{77,28},{121,31},{139,35},{-46,-23},{28,-26},{151,-33},{-99,19},{103,1}};
        for(auto& c:at){float a=c[0]*deg+turn,w=c[1]*deg;V n{sinf(a)*cosf(w),sinf(w),cosf(a)*cosf(w)};g.oval(o+n*(r*1.004f),V{1,1,1}*(r*.022f),Paint(ember(2.2f*lights+.01f),LAMP,.3f),8,6);}
        g.patch(48,2,[&](float u,float v){float a=u*tau,q2=r*(1.0f+.16f*v);return Vertex(o+V{q2*sinf(a),q2*cosf(a),-r*.25f},Paint(V{.30f,.62f,1.15f}*(.42f*sq(1-v)+.002f),LAMP,.3f),Q{},Z);},true,-1);
    }
    static void thread(Mesh& g,V o,float up=6000){g.rod(o,o+Y*up,2.0f,Paint(0xb8c4e0,CLOTH,.9f),5);}
    // Things nobody on the hill would think of: a spiral tower, an umbrella tree, a rack of glass bells.
    // A tube leaves its length in uv.z, where MATTE looks for its finish; this makes it plain again.
    static void plain(Mesh& g,size_t from){for(size_t i=from;i<g.v.size();i++)g.v[i].uv.zw=simd_float2{0,0};}
    void spire(Mesh& g,V o,float h,float r,V a,V b,float built=1,int turns=7)const{
        const size_t from=g.v.size();
        g.tube(turns*28,16,[&](float u){float v=std::min(u,built),q=v*turns*tau+pi,w=r*(1-.80f*v);return Q{o.x+w*sinf(q),o.y+h*v-h*.05f*ss(.05f,0,u),o.z+w*cosf(q),(.62f*h/turns)*(1-.55f*v)*(.05f+.95f*powf(sat(u/.05f),.5f))*(u<=built+.02f?1.f:.01f)};},Paint(a,MATTE,.5f));plain(g,from);
        for(int i=0;i<turns*3;i++){float v=(i+.5f)/(turns*3),q=v*turns*tau+pi,w=r*(1-.80f*v)+.46f*h/turns*(1-.55f*v);const float on=v<built?1.f:.001f;V p=o+V{w*sinf(q),h*v,w*cosf(q)};g.oval(p,V{1,1,1}*(h*.013f*on),Paint(b,MATTE,.4f),8,6);for(size_t k=g.v.size()-9*7;k<g.v.size();k++)g.v[k].uv=Q{0,0,-4,.75f};}
    }
    void parasol(Mesh& g,V o,float h,float r,V a,V b,float sway=0)const{
        const size_t from=g.v.size();V top=o+V{sway,h,0};g.curve({four(o,r*.09f),four(mix(o,top,.5f)+X*(r*.10f),r*.065f),four(top,r*.05f)},Paint(b*.8f,MATTE,.6f),14,12);plain(g,from);
        g.patch(48,10,[&](float u,float v){float q=u*tau,rib=.94f+.06f*fabsf(cosf(q*4)),w=r*v*rib;return Vertex(top+V{w*sinf(q),r*.42f*(1-v*v)-r*.10f*v*(1-rib)*6,w*cosf(q)},Paint(mix(a,b,.5f+.5f*(sinf(q*4)>0?1.f:-1.f)*ss(.12f,.2f,v)),VELVET,.9f),Q{w*8,q*90,1,0});},true,-1);
        for(int i=0;i<8;i++){float q=(i+.5f)*tau/8;V e=top+V{r*.97f*sinf(q),-r*.03f,r*.97f*cosf(q)};g.rod(e,e-Y*(r*.16f),1.4f,Paint(b,CLOTH,.8f),5);g.oval(e-Y*(r*.19f),V{1,1.2f,1}*(r*.035f),Paint(b,MATTE,.4f),8,6);for(size_t k=g.v.size()-9*7;k<g.v.size();k++)g.v[k].uv=Q{0,0,-4,.8f};}
    }
    void ringed(Mesh& g,V o,float r,V a,V b)const{
        ball(g,o,r,a,b,9,.4f);Frame f=Frame{o}.turn(Z,.34f).turn(X,.42f);Scope s(g,f);
        for(int k=0;k<4;k++)g.patch(90,2,[&](float u,float v){float q=u*tau,w=r*(1.34f+.19f*k+.155f*v);return Vertex(V{w*sinf(q),0,w*cosf(q)},Paint(mix(a,b,.25f*k+.1f)*1.1f,MATTE,.7f),Q{0,0,-4,.18f},Y);},true,-1);
    }

    // ================================================================ the night sea and what sails on it
    static float swell(float x,float z,float t,float run){x+=run;return 44*sinf(x*.0015f+t*.62f)+26*sinf(z*.0024f-t*.55f+x*.0008f)+11*sinf(x*.0052f+z*.0031f+t*1.1f);}
    void sea(Mesh& g,float t,float run,float level=0,float turn=0,float near_=4800)const{ // run: how far the water has gone by; turn: which way the view looks
        const Frame way=Frame{}.turn(Y,turn);
        g.patch(190,120,[&](float u,float v){const V w=way.dir(V{(u-.5f)*mix(15000.f,40000.f,v),0,mix(near_,-21000.f,v*v*.72f+v*.28f)});const float x=w.x,z=w.z,e=30;float h=swell(x,z,t,run);V n=unit(V{h-swell(x+e,z,t,run),e,h-swell(x,z+e,t,run)});float k=.5f+.5f*hum((x+run)*.0009f,z*.0011f);
            return Vertex(V{x,level+h,z},Paint(mix(rgb(0x0b1a44),rgb(0x1a3a72),k),GLAZE,.58f),Q{},n);});
        Dice d{404};d();for(int i=0;i<1500;i++){float x=d()*30000,z=mix(4200.f,-24000.f,d()),b=d(),q=d();x=fmodf(x-run,30000.f);if(x<0)x+=30000;x-=18000;float k=.35f+.65f*sinf(t*(1.3f+q)+i);spark(g,{x,level+swell(x,z,t,run)+5+6*q,z},(5.f+8*b*b)*(1-z*.00006f),(q<.7f?V{1.f,.96f,.86f}:V{.6f,.86f,1.25f})*(1.2f*sat(k)+.05f),5);}
    }
    struct Deck {static constexpr float Y0=560,LENGTH=3000,BEAM=560,WHEEL_X=560,WHEEL_Y=505,WHEEL_R=205,CREW_X=205;};
    static V helm(){return {Deck::WHEEL_X,Deck::Y0+Deck::WHEEL_Y,0};}
    static V compassAt(){return {770,Deck::Y0+640,-330};}  // on the far side of the wheel, so it never hides a face or the hands
    void wheel(Mesh& g,Frame f,float r,float a,Paint rim,Paint hub)const{ // f.z: along its axle
        Scope s(g,f.turn(Z,a));g.tube(56,10,[&](float u){float q=u*tau;return four(V{r*sinf(q),r*cosf(q),0},r*.075f);},rim,Z);g.tube(56,8,[&](float u){float q=u*tau;return four(V{r*.93f*sinf(q),r*.93f*cosf(q),r*.07f},r*.022f);},hub,Z);
        for(int i=0;i<8;i++){float q=i*tau/8;V e{sinf(q),cosf(q),0};g.tube(18,10,[&](float u){float w=u<.12f?.05f:.036f+.018f*sinf(u*22);return four(e*(r*u*1.06f),r*w);},rim,Z);g.tube(10,10,[&](float u){return four(e*(r*(1.04f+.26f*u)),r*(.040f+.030f*sinf(pi*(.15f+.75f*u))));},rim,Z);}
        g.oval({0,0,0},{r*.17f,r*.17f,r*.12f},hub,24,14);
    }
    // The compass: its needle is where this mind is going, and nothing in the rocking or the steering moves it.
    void compass(Mesh& g,Frame f,float r,float want,bool grown,float t)const{
        Scope s(g,f);Craft c(g);Paint brass(grown?0x2a4f9a:0xd9a94e,grown?STEEL:BRASS,.26f);
        {Scope on(g,Frame{}.turn(X,pi*.5f));c.spin({0,0,0},{{0,-r*.52f},{r*.55f,-r*.48f},{r*.92f,-r*.26f},{r*1.10f,0},{r*1.16f,r*.05f},{r*1.12f,r*.11f},{r*1.02f,r*.10f},{r*.99f,0}},brass,64);}
        const auto& q=art.pieces[grown?art.dialBlue:art.dial];
        g.patch(64,8,[&](float u,float v){float a=u*tau;P p{300+v*297*sinf(a),300+v*297*cosf(a)};Q uv=art.uv(q,p);if(grown)uv.w=.85f;return Vertex(V{r*v*sinf(a),r*v*cosf(a),1},Paint(V{1,1,1},grown?DISPLAY:PRINT,.7f),uv,Z);},true,-1);
        const float a=want+.012f*sinf(t*1.9f);V e{sinf(a),cosf(a),0},n{e.y,-e.x,0};
        for(int k:{1,-1})g.patch(2,8,[&](float u,float v){float w=(u-.5f)*r*.20f*(1-v);V at=e*(k*r*(.02f+.76f*v))+n*w+Z*(r*(.13f-.05f*fabsf(2*u-1)));return Vertex(at,k>0?Paint(grown?cherenkov(2.4f):V(rgb(0x2f8f8a)*1.1f),grown?LAMP:ENAMEL,.3f):Paint(0x2a2430,ENAMEL,.35f),Q{},unit(Z+n*((u-.5f)*1.2f)));},false,k>0?-1:-1);
        g.oval({0,0,r*.15f},{r*.065f,r*.065f,r*.05f},brass,18,10);
    }
    static float halfBeam(float x){float u=std::clamp(x/(Deck::LENGTH*.5f),-1.f,1.f);return Deck::BEAM*powf(std::max(0.f,1-powf(fabsf(u),u>0?2.2f:4.2f)),.62f);}
    static float sheer(float x){float u=x/(Deck::LENGTH*.5f);return Deck::Y0+210+230*u*u*(u>0?1.25f:1.0f);}
    void ship(Mesh& g,Frame f,const Hull& h,float t,float steer,float want,float spin_=0)const{
        Scope s(g,f);Craft c(g);const float L=Deck::LENGTH;Paint plank(h.plank,h.grown?GLAZE:WOOD,h.grown?.50f:.42f),trim(h.trim,h.grown?STEEL:BRASS,.28f),dark(rgb(h.plank)*.55f,h.grown?GLAZE:WOOD,.5f);
        auto side=[&](float x,float v){float b=halfBeam(x),top=sheer(x),u=x/(L*.5f),keel=40+250*powf(fabsf(u),3.f)*(u>0?1.3f:.8f);float a=(v-.5f)*pi;return V{x,top-(top-keel)*powf(std::max(0.f,cosf(a)),.78f),b*sinf(a)*(1+.10f*cosf(a))};};
        g.patch(64,30,[&](float u,float v){float x=mix(-L*.5f,L*.5f,u);V q=side(x,v);float lap=fabsf(sinf(v*pi*9));Vertex w(q,Paint(V(plank.c)*(.78f+.26f*lap),plank.kind,plank.rough),Q{q.x,q.y+q.z*.4f,0,0});return w;},false,1);
        g.patch(48,8,[&](float u,float v){float x=mix(-L*.47f,L*.47f,u);const float top=sheer(x),e=x/(L*.5f),keel=40+250*powf(fabsf(e),3.f)*(e>0?1.3f:.8f),a=acosf(powf(sat((top-Deck::Y0)/(top-keel)),1/.78f)),b=halfBeam(x)*.965f*sinf(a)*(1+.10f*cosf(a));return Vertex(V{x,Deck::Y0,mix(-b,b,v)},Paint(V(plank.c)*(.9f+.16f*(int(v*8)&1)),plank.kind,.5f),Q{x,v*b*2,0,0},Y);},false,-1);
        g.patch(64,10,[&](float u,float v){const float x=mix(-L*.5f,L*.5f,u),e=x/(L*.5f),top=sheer(x),keel=40+250*powf(fabsf(e),3.f)*(e>0?1.3f:.8f),y=mix(std::max(Deck::Y0+0.f,keel+8),top,v),a=acosf(powf(sat((top-y)/(top-keel)),1/.78f));
            return Vertex(V{x,y,-halfBeam(x)*.955f*sinf(a)*(1+.10f*cosf(a))},dark,Q{x,v*200,0,0},Z);},false,1); // the far wall, seen from inside: it follows the hull
        for(int k:{-1,1})g.tube(48,10,[&](float u){float x=mix(-L*.5f,L*.5f,u);return four(V{x,sheer(x),k*halfBeam(x)},20.f);},trim,Y);
        {const float bow=L*.5f,top=sheer(bow)+190,R=84; // the stem: along the keel, up the bow, into a scroll
        g.tube(110,12,[&](float u){V q;float r;
            if(u<.22f){const float x=bow*mix(.80f,1.f,u/.22f);q=side(x,.5f);r=mix(15.f,27.f,u/.22f);}
            else if(u<.52f){const float w=(u-.22f)/.30f;q=V{bow+46*w*w,mix(side(bow,.5f).y,top,w),0};r=mix(27.f,21.f,w);}
            else{const float w=(u-.52f)/.48f,a=-w*tau*1.55f,k=mix(R,16.f,powf(w,.85f));q=V{bow+46-R+k*cosf(a),top-k*sinf(a),0};r=mix(21.f,12.f,w);}
            return four(q,r);},trim,Z);} // a spiral, not a figurehead
        // mast, and a patched sail set fore and aft
        const V foot{-330,Deck::Y0,0},head_{-330,Deck::Y0+2350,0};g.tube(12,14,[&](float u){return four(mix(foot,head_,u),mix(42.f,20.f,u));},Paint(rgb(h.plank)*.8f,plank.kind,.45f));g.oval(head_+Y*20,{36,36,36},trim,16,10);
        const V a0=foot+V{-20,470,0},a1=foot+V{-1240,640,0},b0=head_-Y*180.f,b1=foot+V{-900,2050,0};g.rod(foot+Y*430,a1+V{-60,0,0},22,trim,12);g.rod(b0-X*0.f,b1+V{-50,26,0},16,trim,10);
        const auto& q=art.pieces[art.quilt];const float puff_=150+22*sinf(t*1.1f);
        auto cloth=[&](float u,float v){V p=mix(mix(a0,a1,u),mix(b0,b1,u),v);return p+Z*(puff_*sinf(pi*sat(u*.94f+.03f))*sinf(pi*sat(v*.9f+.05f))+9*sinf(u*9+t*2.2f)*u);};
        if(!h.grown){
            for(int k:{1,-1})g.patch(26,26,[&](float u,float v){V p=cloth(u,v);Q w=art.uv(q,P{3+u*(q.w-6.f),3+v*(q.h-6.f)});return Vertex(p+Z*(k*2.f),Paint(rgb(h.sail),PRINT,.9f),w);},false,-float(k));
            {V o=cloth(.48f,.46f);Frame e=Frame{o+V{0,-250,16}}.turn(Y,-.05f);art.flat(g,art.spiral,e,.96f,4);}
        }else for(int k=0;k<9;k++)for(int d:{0,1})g.tube(16,5,[&](float u){float w=(k+.5f)/9;return four(d?cloth(u,w):cloth(w,u),4.2f);},Paint(cherenkov(1.5f),LAMP,.3f),Z);
        // shrouds, a lantern at the stern
        for(int k:{-1,1})g.rod(head_-Y*60,V{260,sheer(260),k*halfBeam(260)},4,dark,6);
        V lamp{-L*.44f,sheer(-L*.44f)+300,0};g.rod({lamp.x,sheer(lamp.x)-60,0},lamp+Y*130,11,trim,10);lantern(g,lamp,72,h.grown?1.7f:1.35f,h.grown?cherenkov(1.2f):V{.36f,.95f,.82f});
        // the helm: a pillar with SMART on it, the wheel, the compass that says what it WANTS
        const V w=helm();c.box({w.x+42,Deck::Y0+(Deck::WHEEL_Y-60)*.5f,0},{86,Deck::WHEEL_Y-60.f,210},14,Paint(rgb(h.plank)*1.15f,plank.kind,.38f));c.box({w.x+42,w.y-40,0},{110,60,240},16,trim);
        g.rod({w.x+80,w.y,0},{w.x-40,w.y,0},22,trim,16);wheel(g,Frame::look({w.x-34,w.y,0},-X),Deck::WHEEL_R,steer,Paint(h.grown?0x2a4f9a:0x7a4526,h.grown?STEEL:WOOD,.32f),trim);
        {const int id=h.grown?art.smartBlue:art.smart;Frame p=Frame::look({w.x+60,w.y+Deck::WHEEL_R*1.36f,0},unit(V{.60f,.10f,.80f}));g.rod({w.x+60,w.y,0},p.o+Y*8,9,trim,10);if(h.grown)art.shine(g,id,p,.62f,.9f);else art.flat(g,id,p,.62f,5);}
        const V o=compassAt();g.tube(18,14,[&](float u){return four(V{o.x-20*u,mix(Deck::Y0,o.y-90,u),o.z-20*u},mix(44.f,20.f,u)+10*bell((u-.5f)/.12f));},Paint(rgb(h.plank)*1.1f,plank.kind,.38f));
        compass(g,Frame::look(o,unit(V{.60f,.46f,.74f})),165,want,h.grown,t);
        if(h.grown)lace(g,t,side);
    }
    // The hull of the ship nobody sails is a lattice of light: the mind that was grown from numbers.
    template<class F> void lace(Mesh& g,float t,F side)const{
        const float L=Deck::LENGTH;auto at=[&](int i,int j){V q=side(mix(-L*.47f,L*.47f,i/14.f),.54f+.44f*j/4.f);return q+unit(V{0,-.2f,1})*7.f;};
        for(int i=0;i<=14;i++)for(int j=0;j<=4;j++){
            const float beat=.55f+.45f*sinf(i*1.3f+j*2.1f-t*2.6f);g.oval(at(i,j),V{1,1,1}*13.f,Paint(cherenkov(.7f+2.1f*beat),LAMP,.3f),8,6);
            if(i<14){g.rod(at(i,j),at(i+1,(j+(i&1?1:4))%5),2.8f,Paint(cherenkov(.35f+.8f*beat),LAMP,.3f),5);g.rod(at(i,j),at(i+1,j),2.2f,Paint(cherenkov(.30f+.5f*beat),LAMP,.3f),5);}
        }
    }
    void rock(Mesh& g,V o,float r,int seed)const{stone(g,o,r,seed,0,.92f);Dice d{uint32_t(seed*91)};d();for(int i=0;i<4;i++){float a=d()*tau;stone(g,o+V{r*.8f*sinf(a),-r*.35f*d(),r*.8f*cosf(a)},r*(.3f+.25f*d()),seed*7+i,0,.9f);}}

    // ================================================================ on Earth
    // The plant that is watered with numbers. grown: 0..1. Every node is a sum; every line is a weight.
    struct Node {V at;float when;};
    static Node bud(int layer,int k,int n,float t){float h=layer/7.f,r=(60+250*sinf(pi*(.10f+.86f*h)))*(n>1?1.f:0.f),a=k*tau/n+layer*.55f+.05f*sinf(t*.7f+layer);return {V{r*sinf(a),180+layer*205.f+18*sinf(k*2.3f),r*cosf(a)*.86f},h*.86f+.05f*(k/float(n))};}
    static constexpr int COUNT[8]={1,3,5,7,8,7,5,3};
    void plant(Mesh& g,V o,float grown,float t,float bright=1)const{
        auto on=[&](const Node& n){return ss(n.when,n.when+.10f,grown*1.12f);};
        for(int j=0;j<8;j++)for(int k=0;k<COUNT[j];k++){
            Node a=bud(j,k,COUNT[j],t);const float w=on(a),beat=.5f+.5f*sinf(t*2.4f-j*1.1f+k*1.9f);
            g.oval(o+a.at,V{1,1,1}*(.02f+(17+5*beat)*w),Paint(cherenkov((.8f+1.9f*beat)*bright),LAMP,.3f),12,8);
            if(j<7)for(int q=0;q<COUNT[j+1];q++){Node b=bud(j+1,q,COUNT[j+1],t);const float e=on(b);V p0=o+a.at,p1=o+mix(a.at,b.at,e);const float flow=.4f+.6f*sinf(t*3.1f-j*1.4f+k+q*2.2f);g.rod(p0,p1,e>.01f?1.5f+1.3f*sat(flow):.01f,Paint(cherenkov((.28f+.85f*sat(flow))*bright),LAMP,.3f),5);}
        }
        g.curve({four(o-Y*60,20),four(o+Y*60,15),four(o+Y*170,10)},Paint(cherenkov(.9f*bright),LAMP,.3f),10,8);
    }
    void pot(Mesh& g,V o,float r,float h)const{Craft c(g);c.spin(o,{{0,0},{r*.72f,0},{r*.80f,h*.1f},{r*.96f,h*.80f},{r*1.10f,h*.82f},{r*1.12f,h*.98f},{r*1.06f,h},{r*.94f,h*.97f},{r*.92f,h*.86f},{0,h*.84f}},Paint(0xb8623f,MATTE,.74f),56);
        Dice d{8};d();for(int i=0;i<160;i++){float a=d()*tau,q=r*.86f*sqrtf(d());g.oval(o+V{q*sinf(a),h*.86f,q*cosf(a)},V{1,.7f,1}*(9+13*d()),Paint(rgb(0x3a2a22)*(.7f+.6f*d()),MATTE,.95f),6,4);}}
    void can(Mesh& g,Frame f)const{ // a copper watering can; f at the handle's grip, the spout towards +x
        Scope s(g,f);Paint cu(0xd98a5a,BRASS,.30f);Craft c(g);c.spin({0,-250,0},{{0,0},{86,0},{92,14},{88,150},{74,172},{70,172},{80,148},{82,16},{0,12}},cu,36);
        g.curve({four(V{78,-200,0},19),four(V{160,-150,0},15),four(V{228,-70,0},12)},cu,18,12);{Scope r(g,Frame::look({236,-60,0},unit(V{.75f,.60f,0})).turn(X,pi*.5f));c.spin({0,0,0},{{12,0},{34,30},{34,36},{0,40}},cu,24);}
        g.tube(24,9,[&](float u){float a=mix(-.25f,pi+.25f,u);return four(V{76*cosf(a),-74+76*sinf(a),0},8.f);},cu,Z);
    }
    void sprout(Mesh& g,V o,float h,uint32_t seed,V leaf,float t)const{ // an ordinary plant in an ordinary pot
        pot(g,o,h*.24f,h*.30f);Dice d{seed*53+1};d();for(int i=0;i<11;i++){float a=i*2.4f,l=h*(.45f+.35f*d()),up=.5f+.8f*d();V b=o+Y*(h*.27f),e=unit(V{sinf(a),up,cosf(a)}),m=b+e*(l*.55f)+Y*(l*.10f),z=b+e*l+V{4*sinf(t*.8f+i),-l*.16f,0};
            g.patch(4,8,[&](float u,float v){V p=(1-v)*(1-v)*b+2*v*(1-v)*m+v*v*z,s=unit(cross(e,Y),X);float w=h*.095f*sinf(pi*powf(v,.8f))+1.5f;return Vertex(p+s*((u-.5f)*2*w)-Y*(w*.35f*sq(2*u-1)),Paint(leaf*(.75f+.5f*v),MATTE,.5f),Q{});});}
    }
    void glasshouse(Mesh& g,float t)const{
        Craft c(g);Paint iron(0xdfe6e2,GLAZE,.4f);const float R=2300,Z0=-1900;
        g.patch(30,30,[&](float u,float v){float x=(u-.5f)*6400,z=mix(7000.f,Z0-200,v);return Vertex(V{x,0,z},Paint(rgb(0x8a7a6a)*(.85f+.22f*((int(u*30)+int(v*30))&1)),MATTE,.7f),Q{},Y);},false,-1);
        g.patch(60,30,[&](float u,float v){float x=(u-.5f)*26000,z=mix(Z0-150,-12000.f,v);return Vertex(V{x,-14+90*v*hum(x*.0006f,z*.0008f),z},Paint(mix(rgb(0x0f2622),rgb(0x1c3f35),.5f+.5f*hum(x*.0011f,z*.0013f)),VELVET,.95f),Q{x,z,1,0});}); // the lawn outside
        auto rib=[&](float z){g.tube(48,8,[&](float u){float a=u*pi;return four(V{R*cosf(a),500+R*.92f*sinf(a),z},17.f);},iron,Z);for(int s:{-1,1})g.rod({s*R,0,z},{s*R,500,z},17,iron,8);};
        for(int i=0;i<4;i++)rib(Z0+i*820.f);for(int i=1;i<12;i++){float a=i*pi/12;g.rod({R*cosf(a),500+R*.92f*sinf(a),Z0},{R*cosf(a),500+R*.92f*sinf(a),Z0+2460},9,iron,6);}
        for(int i=-5;i<=5;i++){float x=i*410.f,y=500+R*.92f*sqrtf(std::max(0.f,1-sq(x/R)));g.rod({x,0,Z0},{x,y,Z0},9,iron,6);}for(float y:{640.f,1280.f,1920.f}){float w=y<500?R:R*sqrtf(std::max(0.f,1-sq((y-500)/(R*.92f))));g.rod({-w,y,Z0},{w,y,Z0},9,iron,6);}
        for(int s:{-1,1}){c.box({s*1720.f,560,-1250},{900,36,420},6,c.honey);for(int k:{-1,1})c.box({s*1720.f+k*400,280,-1250},{40,560,380},5,c.oak);for(int k=0;k<3;k++)sprout(g,{s*1720.f+(k-1)*290.f,578,-1250},330+60*k,uint32_t(k+s*5+9),k==1?rgb(0x7fae5a):rgb(0x4f8f5a),t);sprout(g,{s*2060.f,0,-600},820,uint32_t(33+s),rgb(0x4a8a58),t);}
    }
    // A house in a nest: what the people on the blue world mean by "right".
    static constexpr float ROOM_R=1750;
    void house(Mesh& g,float t)const{
        Craft c(g);const float R=ROOM_R;twigs(g,{0,-330,-300},R*1.10f,71,230,.22f);
        g.patch(48,8,[&](float u,float v){float a=u*tau;return Vertex(V{R*v*sinf(a),0,-300+R*v*cosf(a)},Paint(rgb(0xb07a4c),WOOD,.42f),Q{R*v*sinf(a),R*v*cosf(a),0,0},Y);},true,-1);
        g.patch(72,14,[&](float u,float v){float a=mix(-pi*.60f,pi*.60f,u)+pi;return Vertex(V{R*sinf(a),v*1980,-300+R*cosf(a)},Paint(mix(rgb(0xd98f5e),rgb(0xeab27c),v),MATTE,.85f),Q{a*R,v*1980,2,.5f},unit(V{-sinf(a),0,-cosf(a)}));},false,1);
        auto on=[&](float a,float y,float in=20){a+=pi;V n{-sinf(a),0,-cosf(a)};return Frame::look(V{(R-in)*sinf(a),y,-300+(R-in)*cosf(a)},n);};
        // two windows full of night, a clock, pictures, a shelf
        for(float a:{-.52f,.52f}){Scope s(g,on(a,1130));c.box({0,0,-6},{560,640,16},4,Paint(rgb(0x1a3166),MATTE,.5f));for(int k=0;k<9;k++)spark(g,{-220+53.f*k,-200+fmodf(k*173.f,420.f),8},5,V{1.2f,1.1f,.9f});for(int k:{-1,1}){c.box({k*290.f,0,6},{44,700,44},6,c.linen);c.box({0,k*330.f,6},{620,44,44},6,c.linen);}c.box({0,0,6},{26,640,26},4,c.linen);c.box({0,0,6},{560,26,26},4,c.linen);
            for(int k:{-1,1})g.patch(12,10,[&](float u,float v){float x=k*(210+150*u*(.6f+.4f*v));return Vertex(V{x,380-760*v,46+18*sinf(u*19)},Paint(0xc9503a,VELVET,.9f),Q{u*200,v*700,1,0});},false,k>0?-1:1);}
        for(int k=0;k<4;k++){Scope s(g,on(-.13f+k*.088f,1180+(k&1)*130));c.box({0,0,0},{120,150,16},4,k&1?c.oak:c.honey);c.box({0,0,6},{94,124,10},2,Paint(k==0?0x8fb7c9:k==1?0xe6c77a:k==2?0xc98f8a:0x9ab88a,MATTE,.8f));g.oval({0,-10,10},{22,26,6},Paint(0x4a3a34,MATTE,.8f),14,10);}
        // a round table, a lamp over it, bread and soup
        const V T{0,0,-330};c.cylinder(T+Y*640,560,34,c.honey,64,8);g.tube(12,16,[&](float u){return four(mix(T+Y*10,T+Y*640,u),70-30*sinf(pi*u));},c.oak);c.cylinder(T,250,24,c.oak,40,6);
        for(int k=0;k<4;k++){float a=k*pi/2+.6f;V p=T+V{330*sinf(a),674,330*cosf(a)};c.spin(p,{{0,0},{44,0},{78,34},{80,40},{72,40},{40,10},{0,8}},c.white,32);g.oval(p+Y*26,{60,6,60},Paint(0xd9822f,MATTE,.4f),20,8);}
        g.oval(T+V{30,720,20},{120,52,70},Paint(0xb8743a,MATTE,.8f),28,14);
        V L=T+V{0,1560,0};g.rod(L+Y*200,L+Y*1600,5,c.ink,6);c.spin(L,{{250,0},{244,8},{120,150},{44,190},{0,196}},Paint(0xd8643a,ENAMEL,.35f),48);g.oval(L+Y*16,{80,60,80},Paint(V{2.2f,1.45f,.62f},LAMP,.3f),20,12);
        // thatch, just its eave, and seven big stones in the twigs, all alight
        for(int k=0;k<120;k++){float a=mix(-1.75f,1.75f,k/119.f)+pi;V e{(R+120)*sinf(a),1990+30*hum(k*.7f,1),-300+(R+120)*cosf(a)};g.curve({four(e+V{-sinf(a),1.1f,-cosf(a)}*420.f,16),four(e+Y*40,20),four(e+V{sinf(a),-.8f,cosf(a)}*70.f,8)},Paint(rgb(0xb8934e)*(.8f+.3f*hum(k,3)),MATTE,.9f),6,6);}
        for(int k=0;k<7;k++){float a=(k-3)*.36f;V q{R*1.13f*sinf(a),-150+16.f*(k&1),-300+R*1.13f*cosf(a)};stone(g,q,165,k+500,.95f+.08f*sinf(t*1.7f+k));}
    }
    // The harbour that has its lamps lit for a ship.
    void pier(Mesh& g,float t,float hope)const{
        Craft c(g);for(int i=0;i<26;i++)c.box({(i-12.5f)*252.f,-24,-300},{240,48,2300},6,Paint(rgb(i%3?0x8a6a4a:0x7a5a3e),WOOD,.6f));
        for(int s:{-1,1})for(int k=0;k<3;k++){V p{s*(1180.f+900*k),0,-1300};g.rod(p-Y*900,p+Y*(k==0?2150.f:520.f),k==0?38:52,c.oak,16);if(k==0){g.rod(p+Y*2060,p+V{s*260.f,2140,0},16,c.oak,10);lantern(g,p+V{s*260.f,1960,0},120,.35f+1.25f*hope);}}
        for(float y:{330.f,470.f})g.rod({-3000,y,-1300},{-1180,y,-1300},15,c.oak,8),g.rod({1180,y,-1300},{3000,y,-1300},15,c.oak,8);
    }
    void banner(Mesh& g,float t)const{ // WELCOME, FRIEND
        const auto& q=art.pieces[art.welcome];g.rod({-1180,2060,-1290},{1180,2060,-1290},5,Paint(0x3a2a20,CLOTH,.9f),6);
        for(int k:{1,-1})g.patch(40,6,[&](float u,float v){float x=(u-.5f)*2040,sag=70*(1-sq(2*u-1));return Vertex(V{x,2050-sag-(1-v)*350,-1280+18*sinf(u*9+t*1.6f)*(1-v)+k*2.f},Paint(V{1,1,1},PRINT,.9f),art.uv(q,P{2+(k>0?u:1-u)*(q.w-4.f),2+v*(q.h-4.f)}));},false,-float(k)*-1.f);
    }
    void town(Mesh& g,float t)const{ // seen when we look back from the water
        Craft c(g);Dice d{61};d();for(int i=0;i<13;i++){float x=(i-6)*760.f+120*d.sym(),w=460+160*d(),h=620+560*d(),z=3000+900*d();const unsigned k[]={0xc9b59a,0xb8785a,0x8fa3b0,0xd8c08a,0xa88a9a};Paint wall(rgb(k[i%5])*.8f,MATTE,.85f);c.box({x,h*.5f,z},{w,h,460},8,wall);
            g.patch(1,1,[&](float u,float v){return Vertex(V{x+(u-.5f)*(w+90)*(1-v*.96f),h+v*320,z-250},Paint(rgb(0x5a3a3a),MATTE,.9f),Q{},-Z);},false,-1);g.patch(1,1,[&](float u,float v){return Vertex(V{x+(u-.5f)*(w+90),h-10+v*330,z-270+v*280},Paint(rgb(0x6a4040),MATTE,.9f),Q{},unit(V{0,.6f,-.8f}));},false,-1);
            for(int a=0;a<2;a++)for(int b=0;b<int(h/330);b++){float on=d()<.75f?1.f:.12f;c.box({x+(a-.5f)*w*.46f,230+b*300.f,z-232},{96,130,12},3,Paint(V{1.7f,1.0f,.36f}*on,LAMP,.3f));}}
    }
    // The home drawn in blue light: it knows every line of it. drawn 0..1; gone 0..1 the lines come away and blow off.
    void sketch(Mesh& g,V o,float mm,float drawn,float gone,float t)const{
        vector<vector<Pair>> lines={{{-300,0},{-300,330},{300,330},{300,0},{-300,0}},{{-390,310},{0,620},{390,310}},{{150,505},{150,640},{215,640},{215,452}},{{-230,150},{-230,270},{-110,270},{-110,150},{-230,150}},{{110,150},{110,270},{230,270},{230,150},{110,150}},{{-170,150},{-170,270}},{{170,150},{170,270}},{{-60,0},{-60,190},{60,190},{60,0}}};
        auto person=[&](float x,float h){vector<Pair> q;for(int i=0;i<=14;i++){float a=i*tau/14;q.push_back({x+h*.13f*sinf(a),h*.86f+h*.13f*cosf(a)-60});}lines.push_back(q);lines.push_back({{x-h*.17f,-60},{x-h*.17f,h*.42f-60},{x,h*.70f-60},{x+h*.17f,h*.42f-60},{x+h*.17f,-60}});lines.push_back({{x-h*.34f,h*.44f-60},{x,h*.62f-60},{x+h*.34f,h*.44f-60}});};
        person(-430,250);person(-560,280);person(440,235);person(560,150);
        for(int k=0;k<9;k++){float a=-1.15f+k*.29f;vector<Pair> q;for(int i=0;i<=8;i++){float b=a-.42f+i*.105f;q.push_back({690*sinf(b),-110-(k%3)*34.f+60*(1-cosf(b*1.2f))});}lines.push_back(q);}
        auto at2=[](Pair p){return P{p.x,p.y};};float total=0,sofar=0;for(auto& l:lines)for(size_t i=1;i<l.size();i++)total+=simd_distance(at2(l[i-1]),at2(l[i]));
        int n=0;for(auto& l:lines){Dice d{uint32_t(n*71+5)};d();const float late=.55f*d(),u=sat((gone-late)/.45f);V off=V{420*u*(1+d()),260*u*u*(d.sym()+.4f),-300*u*d()};float spin_=u*2.2f*d.sym();P mid{};for(Pair p:l)mid+=at2(p)/float(l.size());
            auto at=[&](P p){P q=p-mid;q=P{q.x*cosf(spin_)-q.y*sinf(spin_),q.x*sinf(spin_)+q.y*cosf(spin_)}+mid;return o+V{q.x*mm,q.y*mm,0}+off;};
            for(size_t i=1;i<l.size();i++){P e0=at2(l[i-1]),e1=at2(l[i]);float len_=simd_distance(e0,e1),k=sat((drawn*total-sofar)/len_);sofar+=len_;V a=at(e0),b=at(e0+(e1-e0)*k);g.rod(a,b,k>.001f?4.6f*(1-u)+.01f:.01f,Paint(cherenkov(1.9f*(1-u*.8f)),LAMP,.3f),6);}n++;}
    }

    // ================================================================ the wind, the river, the eggs
    // A family on the wing: bodies, and wings that beat from the shoulder and follow through at the tip, with a glide now and then.
    void flock(Mesh& g,float t,V from,V to,float t0_,float t1_,float gap)const{
        static const V at[9]={{0,0,0},{-1.f,.12f,.75f},{-1.1f,-.10f,-.80f},{-2.1f,.20f,1.5f},{-2.3f,-.16f,-1.55f},{-3.2f,.02f,.55f},{-3.5f,.30f,2.2f},{-3.7f,-.22f,-2.3f},{-4.6f,.10f,-.5f}};
        static const unsigned back[9]={0xe08a3c,0x6f86c8,0x8a63b0,0x4f9a8f,0xd9a441,0xc8788e,0x5f7fb8,0x7fae5a,0xb7a4e6};
        const V fwd=unit(to-from),side=unit(cross(fwd,Y)),up=cross(side,fwd);const float u=(t-t0_)/(t1_-t0_);
        for(int k=0;k<9;k++){
            const float ph=k*1.7f,glide=ss(.1f,.7f,sinf(t*.9f+ph)),beat=t*tau*2.1f+ph,amp=mix(.72f,.10f,glide);
            const V o=mix(from,to,u)+fwd*(at[k].x*gap)+side*(at[k].z*gap)+up*(at[k].y*gap+22*sinf(beat-1.2f)*(1-glide)+60*sinf(t*.7f+ph));
            const float bank=.10f*sinf(t*.8f+ph);Scope s(g,Frame::look(o,fwd,unit(up+side*bank)));
            const Paint coat(rgb(back[k]),MATTE,.8f),pale(rgb(0xf4e6cf),MATTE,.85f);
            g.oval({0,0,0},{52,48,118},coat,18,12);g.oval({0,-16,8},{42,38,100},pale,16,10);g.oval({0,30,112},{44,42,46},coat,16,10);g.oval({0,24,166},{9,8,20},Paint(0xf2b54a,MATTE,.6f),8,6);
            for(int f:{1,-1})g.patch(4,4,[&](float a,float b){return Vertex(V{(a-.5f)*2*mix(18.f,58.f,b),6+f*.8f,-96-120*b},coat,Q{},Y*float(f));},false,-float(f));
            for(int q:{-1,1}){const float A=.16f+amp*sinf(beat),B=A+.10f+amp*.9f*sinf(beat-.95f);
                for(int f:{1,-1})g.patch(14,5,[&](float a,float b){
                    const float l=a*400,l1=std::min(l,170.f),l2=l-l1;V m{q*(38+l1*cosf(A)+l2*cosf(B)),20+l1*sinf(A)+l2*sinf(B),0};
                    const float chord=mix(150.f,46.f,a*a),sweep=-20-120*a*a;m.z=62+sweep-b*chord-(b>.99f?14*fabsf(sinf(a*21)):0);
                    return Vertex(m+Y*(f*.8f),Paint(mix(rgb(back[k]),rgb(back[k])*.45f,b*.7f+a*.3f),MATTE,.8f),Q{},Y*float(f));},false,float(q*f));}
        }
    }
    void windsock(Mesh& g,V o,float t,float h=1900)const{
        Craft c(g);g.rod(o,o+Y*h,18,c.oak,12);const V top=o+Y*(h-40);
        g.patch(30,16,[&](float u,float v){float a=u*tau,x=60+v*760,r=mix(120.f,52.f,v);V m=top+V{x,-70*v*v+26*sinf(t*2.3f-v*5)*v,30*sinf(t*1.7f-v*4)*v};return Vertex(m+V{0,r*cosf(a),r*sinf(a)},Paint(int(v*5.99f)&1?0xf3e6cc:0xc9772f,CLOTH,.85f),Q{a*100,v*760,0,0});},true,-1);
        g.tube(30,8,[&](float u){float a=u*tau;return four(top+V{60,122*cosf(a),122*sinf(a)},6.f);},c.brass,X);
    }
    void streaks(Mesh& g,float t,V mid,V room,int n=16)const{ // the wind itself, a few leaves on it
        Dice d{27};d();for(int i=0;i<n;i++){float y=(2*d()-1)*room.y,z=(2*d()-1)*room.z,sp=700+500*d(),x=fmodf(d()*2*room.x+t*sp,2*room.x)-room.x,a=t*3+i;V o=mid+V{x,y+60*sinf(t*1.3f+i),z};Frame f=Frame{o}.turn(Z,a).turn(X,a*.7f);Scope s(g,f);const V leaf=i%3==0?rgb(0xd98f3a):i%3==1?rgb(0x9ab86a):rgb(0xc9643a);
            for(int k:{1,-1})g.patch(3,5,[&](float u,float v){float w=17*sinf(pi*v);return Vertex(V{(v-.5f)*64,(u-.5f)*2*w,5*sinf(v*3)+k*.6f},Paint(leaf,MATTE,.6f),Q{},Z*float(k));},false,-float(k));}
    }
    void signpost(Mesh& g,V o)const{Craft c(g);c.box(o+Y*640,{58,1280,58},8,c.oak);c.box(o+Y*1290,{84,24,84},8,c.oak);art.flat(g,art.river,Frame{o+V{-190,960,36}}.turn(Z,.04f),.92f,20);art.flat(g,art.home,Frame{o+V{190,770,38}}.turn(Z,-.03f),.92f,20);}
    static V stream(float u){return {mix(-900.f,-5200.f,u)+900*sinf(u*5.2f),12,mix(3600.f,-11500.f,u)};}
    void valley(Mesh& g,float t)const{ // from the air: the river on one side, home on the other
        g.patch(120,80,[&](float u,float v){float x=(u-.5f)*30000,z=mix(5000.f,-19000.f,v);float w=z<3600&&z>-11500?fabsf(x-stream((3600-z)/15100).x):4000,h=120*hum(x*.0006f,z*.0005f)*ss(500,1800,w)+1500*ss(9000,17000,-z+fabsf(x)*.4f)*(.7f+.3f*hum(x*.0004f,2));return Vertex(V{x,h,z},Paint(mix(rgb(0x1b3f38),rgb(0x35604a),.5f+.5f*hum(x*.0013f,z*.0017f)),VELVET,.95f),Q{x,z,1,0});});
        g.patch(5,90,[&](float u,float v){V m=stream(v),e=unit(stream(v+.01f)-stream(v-.01f)),s=unit(cross(Y,e));float w=300+110*sinf(v*17);return Vertex(m+s*((u-.5f)*2*w)+Y*2.f,Paint(0x7fa6d8,GLAZE,.14f),Q{},unit(V{.05f*sinf(v*170+t*2),1,.05f*cosf(v*130-t*1.6f)}));},false,1);
        Dice d{15};d();for(int i=0;i<150;i++){float v=d();V m=stream(v)+V{(2*d()-1)*260,16,0};spark(g,m,9+9*d(),V{.9f,1.05f,1.4f}*(.2f+1.1f*sat(sinf(t*2+i*1.7f))),5);}
        for(int i=0;i<150;i++){float x=mix(-11000.f,11000.f,d()),z=mix(2600.f,-14000.f,d());if(z<3600&&z>-11500&&fabsf(x-stream((3600-z)/15100).x)<900)continue;float h=260+240*d();for(int k=0;k<3;k++)g.oval({x,h*(.35f+.30f*k),z},V{h*(.36f-.09f*k),h*.30f,h*(.36f-.09f*k)},Paint(rgb(0x2a5a48)*(.8f+.3f*d()),VELVET,.95f),12,8);}
        nest(g,{3300,30,-3000},420,7,1,88,1e3f,74,t);nest(g,{4500,60,-5600},380,5,1,89,1e3f,60,t);nest(g,{2300,40,-6400},380,3,1,90,1e3f,60,t);
    }
    // An egg held up to the light, and the small heart in it.
    void egg(Mesh& g,V o,float r,int seed,float beat_,float tilt)const{
        Scope s(g,Frame{o}.turn(Z,tilt));
        auto skin=[&](V n){return V{n.x*r*.78f*(1-.16f*n.y),n.y*r,n.z*r*.78f*(1-.16f*n.y)};};
        // how far from the heart, in half-widths of it: below 0 is inside
        auto heart=[&](V n){const V q=skin(n);const float k=1.f/(r*.30f*(1+.10f*beat_)),x=fabsf(q.x)*k,y=(q.y+r*.18f)*k;if(y+x>1.f)return hypotf(x-.25f,y-.75f)-.35355f;
            const float m=.5f*std::max(x+y,0.f);return sqrtf(std::min(x*x+sq(y-1),sq(x-m)+sq(y-m)))*((x-y)>0?1.f:-1.f);};
        auto shell=[&](V n){const float halo=n.z>-.2f?expf(-std::max(0.f,heart(n))*1.15f):0;return mix(V{.62f,.40f,.30f},V{1.0f,.62f,.34f},halo)*(.30f+.95f*halo);};
        auto lit=[&](V at,V c,V n){const float m=std::max(c.x,std::max(c.y,c.z));return Vertex(at,Paint(c/m,MATTE,.42f),Q{0,0,-4,m},n);};
        g.patch(240,180,[&](float u,float v){
            float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};const float in=n.z>0?ss(.05f,-.07f,heart(n)):0;
            return lit(skin(n),mix(shell(n),V{1.75f,.62f,.16f}*(1.15f+.35f*beat_),in),n);
        },true);
        // freckles, each its own blot: closer together round the crown, none on the heart
        Dice d{uint32_t(seed*131+17)};d();
        for(int i=0;i<230;i++){
            const float a=d()*tau,h=1-2*powf(d(),1.35f),big=d(),size=r*(.010f+.030f*big*big*big+.006f*d()),turn=d()*tau,wob=d()*tau,deep=.34f+.22f*d();const V n{sinf(a)*sqrtf(1-h*h),h,cosf(a)*sqrtf(1-h*h)};
            if(n.z>0&&heart(n)<.16f)continue;
            const V e=unit(cross(fabsf(n.y)<.9f?Y:X,n)),f=cross(n,e);
            g.patch(12,2,[&](float u,float v){const float q=u*tau+turn,k=(v<.4f?0:v<.9f?.70f:1.f)*size*(1+.24f*sinf(2*q+wob)+.13f*sinf(3*q+2*wob));const V m=unit(n+e*(cosf(q)*k/(r*.85f))+f*(sinf(q)*k/(r*.85f)));
                return lit(skin(m)+m*(r*.0022f),shell(m)*(v<.9f?deep:1.f),m);},true);
        }
    }
    void bunting(Mesh& g,V a,V b,float sag,int n,float t)const{
        const unsigned k[]={0xe8932a,0x3f7f86,0xf1e6cf,0xc9643a,0x8a86cf};auto at=[&](float u){return mix(a,b,u)-Y*(sag*(1-sq(2*u-1)));};g.tube(24,5,[&](float u){return four(at(u),3.f);},Paint(0xd8c8a0,CLOTH,.9f));
        for(int i=0;i<n;i++){float u=(i+.5f)/n,w=.42f/n;V p=at(u-w),q=at(u+w),m=at(u)-Y*(len(b-a)/n*.95f)+Z*(14*sinf(t*1.9f+i));for(int s:{1,-1})g.patch(3,4,[&](float x,float v){return Vertex(mix(mix(p,q,x),m,v)+Z*float(s),Paint(rgb(k[i%5]),CLOTH,.85f),Q{x*80,v*90,0,0},Z*float(s));},false,-float(s));}
    }
};
} // namespace jf::numbers
