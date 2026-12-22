#pragma once
// No. 03 "Grown, Not Crafted": the actor on the bare stage (165.95-168.98, the bridge's theatre).
//   "An actor who plays every drunk in the bar / Still drives home sober, he knows who they are"
// Three masks from the rack snap onto his face, and with each he is somebody else from head to foot: the fool, the king, the
// drunk. On "Still" he takes the mask off: a calm man in a tailcoat, and on "home" he holds up his car key. On "knows" he
// tosses the mask back to its hook, and the camera goes with it.
// The stage, the light's haze, the rack and the masks on it are the film's (src/cinema/songs/grown/sections/bridge-theatre.ts,
// heroes/theatre.ts). A mask is the film's while it is nearer the rack and ours while it is nearer him (HALF).
#include "cutout.hpp"

namespace jf::numbers {
const Outfit PLAYER{.cut=Outfit::MORNING,.cloth=rgb(0x77747d),.second=rgb(0xf1ebdd),.trim=rgb(0xf3eee2),.trousers=rgb(0x45434c),.hair={.62f,.58f,.56f},.whisker=Whisker::PENCIL,.hat=false};

// The film's porcelain masks (sdMask in heroes/theatre.ts, the same numbers), as a mesh. Its own metres: a face 0.27 tall.
struct Visage {
    float mouth,open,brow;int kind;                       // smile +/frown -, how open the eyes, the brow's tilt; 1 king, 2 fool, 4 drunk
    static float ell(V p,V r){float a=len(p/r),b=len(p/(r*r));return a*(a-1)/std::max(b,1e-5f);}
    static float cone(V p,V a,V b,float r1,float r2){V d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return len(p-a-d*h)-mix(r1,r2,h);}
    static float smin(float a,float b,float k){float h=std::max(k-fabsf(a-b),0.f)/k;return std::min(a,b)-h*h*k*.25f;}
    float solid(V p)const{                                // the carved shell without its holes
        const float ax=fabsf(p.x);
        const float nose=cone(p,{0,.03f,.074f},{0,-.028f,.097f},.009f,.017f);
        const float ridge=ell({ax-.045f,p.y-.058f+brow*(ax-.045f)*.8f,p.z-.072f},{.04f,.012f,.018f});
        const float cheek=ell({ax-.055f,p.y+.03f,p.z-.06f},{.032f,.028f,.02f});
        return smin(ell(p,{.1f,.135f,.085f}),std::min({nose,ridge,cheek}),.018f);
    }
    float hole(V p)const{                                 // under 0: an eye or the mouth
        const float ax=fabsf(p.x),c=cosf(brow*.6f),s=sinf(brow*.6f);P q{ax-.043f,p.y-.03f};q={c*q.x+s*q.y,-s*q.x+c*q.y};
        const float o=std::clamp(open,.15f,1.4f);float eye=(hypotf(q.x/.024f,q.y/(.014f*o))-1)*.012f;
        if(kind==4)eye=std::max(eye,q.y-.002f);
        const float r=.07f/std::max(fabsf(mouth),.08f);P m{p.x,p.y+.06f};
        float arc=fabsf(hypotf(m.x,m.y-(mouth>=0?r:-r))-r)-.0045f-.004f*(1-fabsf(mouth));
        arc=std::max(arc,ax-.042f-.012f*fabsf(mouth));
        if(kind==2)arc=std::min(arc,hypotf(m.x,m.y+.006f)-.013f);
        return std::min(eye,arc);
    }
    void build(Mesh& g,const Frame& at,float flash)const{ // `at`: millimetres; its axes are as long as a metre of the mask
        Scope _(g,at);
        const V bisque=V{.93f,.91f,.87f}*(1+1.4f*flash),dark=rgb(0x08070a);
        const float rim=104*deg;
        g.patch(72,40,[&](float u,float v){
            const float an=u*tau,th=v*rim;const V d{sinf(th)*cosf(an),sinf(th)*sinf(an),cosf(th)};
            float r=.16f;for(int i=0;i<40;i++)r-=solid(d*r)*.8f;
            const V p=d*r;const float e=.0012f,o=solid(p);const V n=unit(V{solid(p+X*e)-o,solid(p+Y*e)-o,solid(p+Z*e)-o});
            const bool front=p.z>.02f;const float h=front?hole(p):1,cut=1-ss(-.0012f,.0022f,h),line=front?(1-ss(.002f,.006f,h))*.35f:0;
            return Vertex(p-n*.012f*cut,Paint(mix(bisque*(1-line),dark,cut),cut>.5f?MATTE:GLAZE,cut>.5f?.95f:.22f),Q{},n);
        },true);
        g.patch(48,16,[&](float u,float v){               // the hollow inside
            const float an=u*tau,th=v*rim;const V d{sinf(th)*cosf(an),sinf(th)*sinf(an),cosf(th)};
            const V p=d*V{.088f,.123f,.073f}-Z*.004f;return Vertex(p,Paint(rgb(0x3a3836),MATTE,.9f),Q{},-unit(p/V{.0077f,.015f,.0053f}));
        },true,-1);
        if(kind==2)for(float s:{-1.f,1.f})g.tube(18,16,[&](float u){const V a{s*.055f,.085f,0},b{s*.17f,.21f,-.02f};
            return four(mix(a,b,u)+V{s*.012f*sinf(u*pi),0,0},mix(.030f,.007f,u)*(u>.97f?.4f:1));},Paint(bisque,GLAZE,.22f));
        if(kind==1)g.patch(80,8,[&](float u,float v){      // the crown: five points round the top
            const float an=(u-.5f)*2.6f,top=.16f+.05f*std::max(0.f,cosf(an*5)),y=mix(.095f,top,v);
            const float k=sqrtf(std::max(.02f,1-powf((y-.13f)/.1f,2)));return Vertex(V{sinf(an)*.103f*k,y,cosf(an)*.083f*k-.01f},Paint(bisque,GLAZE,.22f));
        });
    }
};

struct Actor:Cutout {
    Score S{"grown-not-crafted"};
    // The words the film's masks go by (bridge-theatre.ts reads the same ones).
    const float ACTOR=S.at("actor",160),PLAYS=S.at("plays",ACTOR),EVERY=S.at("every",PLAYS),DRUNK=S.at("drunk",EVERY),
        STILL=S.at("Still",DRUNK),HOME=S.at("home",STILL),SOBER=S.at("sober",STILL),KNOWS=S.at("knows",STILL);
    // The same numbers as in bridge-theatre.ts: how long a mask flies in and out, when the last one is tossed and how long it
    // flies, and how much of a flight is ours.
    // A mask leaves EARLY before the next one lands, by a lower road, so they don't cross on his face.
    static constexpr float IN=.16f,EARLY=.13f,OUT=.24f,TOSS=.14f,FLIGHT=.32f,HALF=.5f;
    static constexpr float WORN=1.10f;                    // the masks' size on him: his head is larger than the film's figure's
    const V RACK_A{2.55f,2.05f,-.5f},RACK_B{4.05f,2.05f,-.5f};
    const Visage MASK[3]={{.9f,1.3f,.25f,2},{-.35f,.7f,-.3f,1},{.55f,.9f,.5f,4}};
    vector<Part> parts;
    static const Arm READY,JEST,CAPER,LAPEL,DECREE,TOAST,DANGLE,REEL,TAKE,MASKED,KEY,FLING;
    Actor():Cutout("grown-actor",V{0,0,0},0){
        from=4979/30.f;to=KNOWS+.24f;
        parts.emplace_back(FELIX,S,-1,1.3f);Part& p=parts[0];
        p.marks.clear();p.marks.push_back({0,{0,0,0},0});
        const V house{0,1330,7000};
        // The light finds him: heels together, chin up, a small bow of the head to the house.
        p.at(160).arms(DOWN).face(CALM).look(house).over(.05f);
        p.at(ACTOR-.02f).arms(READY).face(SMUG).spine(-.03f,0,0,.05f).head(-.05f).over(.24f);
        p.at(ACTOR+.20f).head(.16f,0,.03f).spine(.05f).over(.16f);
        // The fool: up on one foot, everything crooked.
        p.at(PLAYS-.06f).left(JEST).right(CAPER).spine(-.02f,.20f,.12f).hips({46,18,0},.12f,.10f).kick(1,{-270,-560,190}).head(-.04f,.10f,.26f).free().over(.15f,.12f);
        // The king: twice the chest, one hand on the lapel, the other over all he owns.
        p.at(EVERY-.06f).left(DECREE).right(LAPEL).spine(-.11f,-.03f,-.12f,.12f).hips({-14,0,0},-.10f,-.02f).stand().head(-.16f,-.22f,-.04f).over(.15f,.08f);
        // The drunk: the knees go, the head comes last. He holds himself up by the air.
        p.at(DRUNK-.05f).left(DANGLE).right(TOAST).spine(.16f,.24f,.10f).hips({70,-46,10},.10f,.10f).head(.20f,.10f,.34f).shoulders(.3f,-.1f).over(.20f,.05f);
        p.at(DRUNK+.17f).left(REEL).right(DANGLE).spine(.20f,-.26f,-.14f).hips({-84,-58,20},-.12f,-.11f).kick(0,{150,-690,130}).over(.30f,.04f);
        p.at(DRUNK+.24f).head(.26f,-.14f,-.36f).over(.32f,.04f);
        p.at(DRUNK+.46f).left(DANGLE).right(TOAST).spine(.10f,.16f,.08f).hips({52,-34,0},.08f,.07f).stand().over(.28f,.03f);
        p.at(DRUNK+.52f).head(.14f,.10f,.24f).over(.28f);
        // "Still": the hand comes up, the mask comes off, and he was never drunk at all.
        p.at(STILL-.15f).left(TAKE).right(DOWN).shoulders(0,0).over(.17f,0);
        p.at(STILL-.03f).spine(0).hips({0,0,0}).head(.02f).face(DELIGHT).over(.26f,.02f);
        p.at(STILL+.06f).left(MASKED).look(house).over(.34f,.02f);
        p.at(STILL+.22f).face(BEAM).head(-.02f,0,.03f).over(.30f);
        p.at(HOME-.10f).right(KEY).face(DELIGHT).over(.26f,.06f);
        p.at(SOBER+.10f).head(.10f,0,.05f).over(.14f);p.at(SOBER+.26f).head(0,.10f,0).over(.2f);
        // "knows": back to its hook with it, without a look at first.
        p.at(KNOWS-TOSS-.16f).left(FLING).spine(0,0,.10f).over(.17f,.10f);
        p.at(KNOWS-TOSS).look(at(hook(2))).over(.14f);
    }
    V hook(int i)const{return mix(RACK_A,RACK_B,(i+.5f)/6)-Y*.36f;}
    int cast()const override{return 1;}
    static float eased(float u){return u<.5f?4*u*u*u:1-powf(-2*u+2,3)*.5f;}
    // 0 on its hook, 1 on his face: the first two, and the third on its way in.
    float worn(int i,float t)const{
        const float on[3]={PLAYS,EVERY,DRUNK},off[3]={EVERY-EARLY,DRUNK-EARLY,1e5f};
        return eased(sat((t-on[i]+IN)/IN))*(1-eased(sat((t-off[i])/OUT)));
    }
    Frame face(const Pose& p)const{                       // where a mask sits on him
        Frame s=p.skull(FELIX);const float k=len(s.x);s.x/=k;s.y/=k;s.z/=k;
        s.o=s.at({0,-34,58});const float m=per*WORN;s.x*=m;s.y*=m;s.z*=m;return s;
    }
    Frame inHand(const Pose& p)const{                     // held by its edge, its face to the house
        const Frame& w=p.bone[WRIST_L];V o=w.at({0,-34,96});
        Frame f;f.z=unit(V{.10f,.12f,1});f.y=unit(-w.z+Y*.2f);f.y=unit(f.y-f.z*dot(f.y,f.z));f.x=cross(f.y,f.z);
        const float m=per*WORN;f.o=o-f.y*.118f*m-f.z*.02f*m;f.x*=m;f.y*=m;f.z*=m;return f;
    }
    static Frame between(const Frame& a,const Frame& b,float u){
        Frame f;f.o=mix(a.o,b.o,u);f.z=unit(mix(unit(a.z),unit(b.z),u));V y=mix(unit(a.y),unit(b.y),u);f.y=unit(y-f.z*dot(y,f.z));f.x=cross(f.y,f.z);
        const float s=mix(len(a.x),len(b.x),u);f.x*=s;f.y*=s;f.z*=s;return f;
    }
    void build(Mesh& g,int,float t)override{
        dressed(g,parts[0],PLAYER,t,{},[&](Mesh& m,const Pose& p){
            const Frame on=face(p);
            for(int i=0;i<3;i++){
                Frame hung;hung.o=at(hook(i));hung.x*=per;hung.y*=per;hung.z*=per;
                const float land[3]={PLAYS,EVERY,DRUNK},flash=t>=land[i]?expf(-(t-land[i])/.12f):0;
                Frame f;
                if(i==2&&t>STILL-.02f){
                    const float u=sat((t-KNOWS+TOSS)/FLIGHT);if(u>=HALF)continue;
                    f=between(on,inHand(p),smooth(sat((t-STILL+.02f)/.16f)));
                    if(u>0){f=between(f,hung,eased(u));f.o+=V{0,.35f,.3f}*per*sinf(pi*u);}
                }else{
                    const float w=worn(i,t);if(w<HALF)continue;
                    const float off=i<2?land[i+1]-EARLY:1e5f;const bool out=t>off;const float arc=sinf(pi*(out?sat((t-off)/OUT):sat((t-land[i]+IN)/IN)));
                    f=between(hung,on,w);f.o+=(out?V{0,-.10f,.22f}:V{0,.35f,.3f})*per*arc;f=f.turn(Y,arc*.9f);
                }
                MASK[i].build(m,f,flash);
            }
            if(t>HOME-.14f)key(m,p,t);
        });
    }
    // A car key on its ring, and the leather tag that hangs from it, swinging.
    void key(Mesh& g,const Pose& p,float t)const{
        const Frame& w=p.bone[WRIST_R];const V o=w.at({10,-58,138});
        const float a=.34f*expf(-(t-HOME)*1.6f)*sinf((t-HOME)*15);
        Frame f;f.o=o;f=f.turn(Z,a);Scope _(g,f);Craft c(g);
        const Paint steel(rgb(0xd8d6d0),BRASS,.18f),hide(rgb(0x8c7a66),JERSEY,.7f);
        g.tube(28,8,[](float u){return four(V{17*sinf(u*tau),-17+17*cosf(u*tau),0},2.6f);},steel);
        {Scope s(g,Frame{{0,-32,0}}.turn(Z,.42f));c.cylinder({0,-16,-3},17,6,steel,28);c.box({0,-62,0},{9,62,4},1.5f,steel);for(int i=0;i<3;i++)c.box({7.f,-60.f-i*11,0},{8,6,4},1,steel);}
        {Scope s(g,Frame{{0,-32,-5}}.turn(Z,-.40f-a*.6f));c.box({0,-44,0},{30,66,5},4,hide);}
    }
    Light light(float t,const Lens&)override{
        Rig r;const V from=at(V{.3f,6.6f,2.3f}),chest=at(V{0,1.1f,0});
        const float strike=sat((t-ACTOR+.04f)/.09f),flick=t<ACTOR+.25f?.75f+.25f*sinf(t*90):1,k=.05f+.95f*strike*flick;
        r.flood(unit(from-chest),V{1.75f,1.68f,1.58f}*k,chest,1700);
        r.light.skyRGB=V{.022f,.026f,.036f};
        r.light.rim=unit(V{.35f,.55f,-1});r.light.rimRGB=V{.42f,.60f,1.05f}*(.35f+.65f*k);
        r.spot(at(V{-1.2f,1.9f,5.2f}),at(V{0,1.35f,0}),20,18,V{1.f,.97f,.92f}*.42f*k,5600,0,.5f,.3f);                 // what the first row gives back
        r.spot(at(V{0,.02f,.7f}),at(V{0,1.0f,0}),70,30,V{1.f,.95f,.86f}*.16f*k,1500,0,.6f,.1f);                      // the pool on the boards
        return r.light;
    }
};
//                       where the hand is (out, up, forward)  the fingers  the palm  the elbow
const Arm Actor::READY {{.30f,-.80f,.26f},{.30f,-.80f,.50f},{-.30f,-.40f,.86f},{.80f,-.40f,-.40f},OPEN};
const Arm Actor::JEST  {{.78f,.52f,.16f},{.30f,.92f,.10f},{-.10f,-.10f,.98f},{.50f,-.80f,-.20f},SPRAY};
const Arm Actor::CAPER {{.80f,-.12f,.20f},{.86f,-.46f,.10f},{.10f,-.60f,.78f},{.20f,.60f,-.70f},SPRAY};
const Arm Actor::LAPEL {{-.10f,-.26f,.50f},{-.80f,.50f,.10f},{.10f,.10f,-1},{.95f,-.30f,-.05f},fingers(.5f,.6f,.7f,.8f,0,V{.2f,.6f,.7f})};
const Arm Actor::DECREE{{.86f,.12f,.36f},{.90f,.20f,.36f},{.10f,-.96f,.20f},{.20f,-.90f,-.30f},OPEN};
const Arm Actor::TOAST {{.52f,.40f,.44f},{.10f,.80f,.50f},{-.86f,.10f,.40f},{.70f,-.60f,-.10f},OPEN};
const Arm Actor::DANGLE{{.42f,-.78f,.34f},{.16f,-.95f,.24f},{-.70f,-.10f,.50f},{.60f,.10f,-.70f},OPEN};
const Arm Actor::REEL  {{.86f,.18f,.24f},{.80f,.44f,.30f},{.10f,-.70f,.66f},{.20f,-.80f,-.40f},SPRAY};
const Arm Actor::TAKE  {{.02f,.30f,.52f},{-.34f,.74f,-.30f},{-.70f,.10f,-.50f},{.90f,-.40f,.10f},GRIP};
const Arm Actor::MASKED{{.40f,-.34f,.52f},{.34f,.42f,.80f},{-.86f,.10f,.30f},{.60f,-.76f,-.10f},GRIP};
const Arm Actor::KEY   {{.20f,.06f,.56f},{.66f,.40f,.52f},{-.34f,-.80f,.40f},{.74f,-.66f,-.10f},PINCH};
const Arm Actor::FLING {{.84f,.16f,.40f},{.86f,.36f,.30f},{-.30f,.10f,.90f},{.30f,-.90f,-.10f},OPEN};
} // namespace jf::numbers
