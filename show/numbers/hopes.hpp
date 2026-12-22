#pragma once
// No. 07, Hopes and Copes: a Victorian comic operetta in a real theatre. The Debunker (June) answers four Hopefuls
// (Felix, four times over). See docs/storyboard-07.md for what every line shows and EDIT.md for how to change it.
//
// Stage: x is screen right, z towards the house. The men play stage left of centre, the Debunker right.
#include "stage.hpp"
#include "company.hpp"
#include "theatre.hpp"
#include "hopes-art.hpp"

namespace jf::numbers {
struct View {V at;float width;float yaw=0,pitch=.05f,push=0;}; // what the lens holds: centre, width in mm, angles, how far it creeps in
struct Shot {float t;int cast;View wide,tall;float iris=0;};    // cast: bit 0 June, bits 1 to 4 the men
enum {J=1,M0=2,M1=4,M2=8,M3=16,MEN=30,ALL=31};

struct Hopes:Show {
    Score S{"hopes-and-copes"};
    HopesArt art;
    Theatre house;
    Part june{JUNE,S,S.voice("lead"),1.f};
    vector<Part> men;
    vector<Shot> shots;
    static constexpr float SKY=-1750,PLANT=-1050,LANE=-420;
    const V HOUSE{0,1500,6500};
    float t0(const char* w,float from=0)const{return S.at(w,from);}

    // ---------------------------------------------------------------- the running order
    const float
        LADIES=t0("ladies"),REASONS=t0("the reasons"),HOPES=t0("the hopes"),COPES=t0("the copes",13),
        NEED=t0("oh surely"),PLANTS=t0("power plants"),HORSES=t0("horses",20),CHANCE=t0("not a chance"),MOTOR=t0("when the motorcar"),
        PASTURE=t0("pasture"),GLUE=t0("glue"),ROBOTS=t0("robots"),BOTHER=t0("it needn't bother"),TALLY1=30.55f;

    Hopes(){
        for(int i=0;i<4;i++){men.emplace_back(FELIX,S,S.voice("choir"),2.3f+i*1.9f);men[i].late=.02f*((i*3)%4);}
        june.singing={P{0,float(S.voice("spoken"))},P{NEED-1,float(S.voice("lead"))}};
        intro();verseOne();
        std::sort(shots.begin(),shots.end(),[](auto& a,auto& b){return a.t<b.t;});
        for(auto* p:company())std::stable_sort(p->cues.begin(),p->cues.end(),[](auto& a,auto& b){return a.t<b.t;});
    }
    vector<Part*> company(){vector<Part*> v{&june};for(auto& m:men)v.push_back(&m);return v;}
    template<class F> void each(F f){for(int i=0;i<4;i++)f(men[i],i);}

    void intro(){
        shots.push_back({0,J,{{0,1720,900},6900,0,.02f,.07f},{{0,1650,900},3500,0,.02f,.07f}});
        shots.push_back({LADIES-.30f,J,{{0,900,900},3300,0,.03f,.04f},{{0,1010,900},1750,0,.03f,.04f}});
        shots.push_back({REASONS-.10f,J,{{20,1270,900},1220,-.10f,.02f,.08f},{{0,1200,900},900,-.10f,.02f,.06f}});
        shots.push_back({HOPES-.16f,ALL,{{0,1350,500},5600,0,.03f,.05f},{{0,1350,500},2900,0,.03f,.05f}});
        shots.push_back({COPES-.12f,MEN,{{0,1010,150},2900,0,.02f,.03f},{{0,1050,150},2100,0,.02f,.03f}});
        june.place(-1,{0,0,900},0);
        june.at(0).arms(HIP).face(SMUG).head(-.06f,.12f,.05f).look(HOUSE).over(.1f);
        june.at(LADIES).arms(WELCOME).face(DELIGHT).spine(.02f,0,0,.25f).head(-.05f,0,0).over(.50f);
        june.at(REASONS).right(WAG).left(HIP).face(SLY).spine(.10f,-.05f,.08f,.1f).head(.06f,.10f,-.10f).over(.5f);
        june.at(t0("superintelligent")).right(ALOFT).face(ARCH).spine(-.02f,.02f,0,.3f).head(-.16f,-.12f,.06f).look({-900,2300,2500}).over(.6f);
        june.at(t0("would surely")).arms(CLASP).face(TENDER).spine(.03f,.05f,-.04f,.1f).head(.02f,.06f,.16f).look(HOUSE).over(.55f);
        june.at(t0("keep us")).arms(SHRUG).face(SLY).head(.03f,-.08f,-.08f).over(.5f);
        june.at(HOPES-.08f).left(ALOFT).right(HIP).face(BEAM).spine(-.04f,.06f,.16f,.35f).hips({-10,0,0},.12f,-.04f).head(-.10f,.32f,.06f).over(.42f,.08f);
        june.go(HOPES+.55f,HOPES+1.65f,{1500,0,820},-.35f);
        june.at(COPES-.1f).right(WELCOME).left(HIP).face(SMUG).head(0,-.3f,-.05f).over(.45f);
        // The men are found in a row, bowlers over their hearts.
        each([&](Part& m,int i){
            m.place(-1,{-1080+720.f*i,0,120.f-60*((i==1)||(i==2))},.10f*(1.5f-i));
            m.at(0).arms(HEART).face(HOPE).head(-.03f,0,.05f*(i&1?1:-1)).look(HOUSE).over(.1f);
            m.at(COPES).right(ALOFT).left(HIP).face(BEAM).spine(-.03f,0,0,.35f).head(-.10f,0,.04f*(1.5f-i)).over(.36f,.10f);
            m.feel(COPES-.3f,1);
        });
        june.feel(LADIES,.5f);june.feel(REASONS,.25f);june.feel(HOPES,.8f);
    }

    void verseOne(){
        const float turn=t0("run the"),line2=t0("it'll need you"),like=t0("carriage"),built=t0("and once");
        shots.push_back({NEED-.22f,MEN,{{-150,1330,-200},5000,.04f,.03f,.05f},{{-250,1400,-200},2700,.04f,.03f,.04f}});
        shots.push_back({line2-.12f,J|M3,{{700,900,200},3500,-.06f,.03f,.05f},{{880,1040,200},2000,-.06f,.03f,.04f}});
        shots.push_back({CHANCE-.10f,J,{{760,1230,760},1150,-.12f,.02f,.05f},{{800,1190,760},880,-.12f,.02f,.05f}});
        shots.push_back({MOTOR-.12f,J,{{150,900,-200},4300,.05f,.03f,.03f},{{360,1000,-200},2500,.05f,.03f,.03f}});
        shots.push_back({t0("was sent")-.10f,0,{{-520,760,LANE},2700,.04f,.03f,.04f},{{-560,820,LANE},1700,.04f,.03f,.04f}});
        shots.push_back({built-.12f,ALL,{{-250,1240,-100},4700,.03f,.03f,.05f},{{-420,1280,-100},2700,.03f,.03f,.04f}});
        shots.push_back({BOTHER-.10f,ALL,{{260,1010,300},3300,-.05f,.03f,.05f},{{330,1040,300},2100,-.05f,.03f,.05f}});
        shots.push_back({TALLY1,0,{{1830,1180,260},1500,-.16f,.02f,.06f},{{1830,1180,260},1080,-.16f,.02f,.06f}});
        // Two crank, two sing the praises of the works.
        each([&](Part& m,int i){
            const V spot[4]={{-1660,0,-330},{-1010,0,330},{-290,0,330},{200,0,-330}};const float yaw[4]={.95f,.14f,-.10f,-.95f};
            m.place(NEED-.24f,spot[i],yaw[i]);
            m.feel(NEED-.2f,1);
            bool crank=i==0||i==3;
            m.at(NEED-.2f).arms(crank?DOWN:CLASP).face(HOPE).spine(crank?.16f:.02f,0,0,.1f).head(0,crank?(i?.55f:-.55f):0,0).look(HOUSE).over(.3f);
            if(crank)for(int h=0;h<2;h++)m.holds.push_back({h,NEED-.4f,ROBOTS+.15f,[this,i,h](float t){return handle(i==3,t,h);},GRIP});
            else{
                m.at(turn-.1f).right(i==1?HEART:WELCOME).left(i==1?WELCOME:HEART).face(DELIGHT).over(.4f);
                m.at(PLANTS).arms(VEE).face(BEAM).spine(-.05f,0,0,.4f).head(-.10f,0,0).over(.38f,.09f);
            }
            m.at(line2+.2f).face(WORRY).look({900,1250,700}).over(.4f);
            if(!crank)m.at(line2+.2f).arms(CLASP).spine(.02f,0,0,0).head(0,0,.06f).over(.5f);
            m.at(built-.2f).face(HOPE).look({0,2600,-200}).over(.4f);
            m.at(ROBOTS+.1f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.10f,0,0,.2f).head(-.12f,0,0).look({-700,1300,-500}).over(.3f,.1f);
            m.at(BOTHER).arms(i&1?SHRUG:HEART).face(PLEAD).spine(.06f,0,0,-.1f).head(.04f,0,.12f*(i&1?1:-1)).look({900,1250,700}).over(.5f);
            m.at(t0("keeping you",BOTHER)).arms(DOWN).face(SORROW).spine(.16f,0,0,-.3f).head(.34f,0,.10f*(i&1?1:-1)).shoulders(-12,-12).free().over(.7f,.02f);
        });
        june.place(line2-.14f,{1500,0,700},-.7f);
        june.go(line2-.12f,line2+1.1f,{820,0,760},-.18f);
        june.feel(NEED,.9f);
        june.at(line2-.1f).arms(DOWN).left(HIP).face(SLY).spine(0,0,0,.2f).head(-.02f,-.2f,0).look({-600,1300,300}).over(.2f);
        june.at(like).left(WELCOME).right(HIP).face(DELIGHT).spine(0,.05f,.18f,.2f).head(-.02f,.30f,.05f).look({1000,1300,LANE}).over(.45f);
        june.at(HORSES).face(ARCH).head(.02f,-.05f,-.10f).look(HOUSE).over(.35f);
        june.at(CHANCE).right(WAG).left(HIP).face(SCOLD).spine(.08f,-.03f,-.04f,.1f).head(.05f,-.05f,.05f).look(HOUSE).over(.32f,.08f);
        june.at(t0("chance",CHANCE)).right(with(STOPIT,FLAT)).face(SMUG).head(-.07f,.05f,-.08f).over(.28f,.1f);
        june.go(MOTOR-.4f,MOTOR+.9f,{1450,0,760},-.4f);
        june.at(MOTOR).left(HIP).right({{.62f,.05f,.62f},{.55f,.10f,.80f},{.1f,1,0},{.5f,-.8f,-.1f},POINT}).face(DELIGHT).spine(0,0,-.16f,.2f).head(0,-.28f,.05f).look({0,900,LANE}).over(.45f);
        june.at(built-.3f).arms(HIP).face(SLY).spine(0,0,-.05f,.2f).head(0,-.15f,.05f).look({-700,1800,-400}).over(.4f);
        june.go(built+.1f,built+1.5f,{980,0,780},-.24f);
        june.at(ROBOTS).right(ALOFT).left(HIP).face(BEAM).over(.35f,.1f);
        june.at(BOTHER).right(WAG).left(HIP).face(ARCH).spine(.05f,0,-.12f,.1f).head(.03f,-.2f,.04f).look({-300,1300,300}).over(.35f);
        june.at(t0("keeping you",BOTHER)).right(OFFER).face(SMUG).spine(0,0,0,.2f).head(-.04f,0,-.08f).look(HOUSE).over(.4f);
    }

    // ---------------------------------------------------------------- machinery
    // The two cranked cogs either side of the works: axle height 830, handle 150 out.
    V axle(int right)const{return {right?-215.f:-1245.f,880,LANE+20};}
    float spin(int right,float t)const{return (right?-1:1)*pi*S.beat(t)*.5f+(right?1.f:0);}
    Frame handle(int right,float t,int hand)const{
        float a=spin(right,t);V o=axle(right)+V{135*cosf(a),135*sinf(a),72.f+(hand==right?46.f:0.f)+10};
        return fist(o,V{0,0,right?(hand?-1.f:1.f):(hand?-1.f:1.f)}*(1),V{right?-.75f:.75f,.05f,-.25f},hand);
    }
    void flown(Mesh& g,int piece,V at,float mm,float in,float out,float t,float thick=18,float yaw=0)const{
        // Down on two wires, landing with a bounce, and up again.
        float y=(1-enter(t,in,.55f,.10f))*3700+leave(t,out,.45f)*3900;
        if(t<in||y>3650)y=9000;
        auto& q=art.pieces[piece];
        art.flat(g,piece,Frame{at+Y*y}.turn(Y,yaw),mm,thick);
        for(int s:{-1,1}){V p=at+V{s*q.w*mm*.3f,y+q.h*mm*.86f,-thick*.5f-3};g.rod(p,p+Y*4200,2.4f,Paint(0x15120f,MATTE,.7f),5);}
    }
    float cards(float t,std::initializer_list<float> flips)const{float n=0;for(float f:flips)n+=smooth(sat((t-f)/.16f));return n;}
    void tally(Mesh& g,float t)const{
        // The score on its easel, downstage right.
        Frame at=Frame{{1830,0,250}}.turn(Y,-.24f);Scope s(g,at);
        Paint wood(0x7a4a28,WOOD,.45f);
        for(int k:{-1,1})g.rod({k*330.f,0,60},{k*150.f,1790,-60},17,wood,10);
        g.rod({0,0,-420},{0,1640,-70},16,wood,10);g.rod({-330,884,34},{330,884,34},20,wood,10);
        Frame face=Frame{{0,900,14}}.turn(X,-.05f);
        art.flat(g,art.board,face,1.06f,22);
        float n=cards(t,{TALLY1+.45f});
        for(int row=0;row<2;row++){
            float v=row?0:n;int k=int(v);float u=v-k;
            Scope card(g,face*Frame{{250,row?115.f:340.f,18}});
            if(u>0){art.flat(g,art.digits[(k+1)%10],Frame{{0,0,0}},1.02f,5);
                art.flat(g,art.digits[k%10],Frame{{0,183,4}}.turn(X,-pi*.92f*u)*Frame{{0,-183,0}},1.02f,4);}
            else{art.flat(g,art.digits[k%10],Frame{},1.02f,5);art.flat(g,art.digits[k%10],Frame{{0,0,-3}},1.02f,4);}
        }
    }
    void wheels(Mesh& g,int piece,V a,V b,float mm,float roll)const{
        auto& q=art.pieces[piece];
        for(V p:{a,b})art.flat(g,piece,Frame{p}.turn(Z,-roll/(q.w*.46f*mm))*Frame{{0,-q.h*.5f*mm,0}},mm,16);
    }
    void sceneOne(Mesh& g,float t)const{
        art.flat(g,art.sky,Frame{{0,-120,SKY}},4.75f);
        for(int s:{-1,1})art.flat(g,art.town,Frame{{s*2050.f,0,SKY+260}},1.55f+.1f*s,20);
        // The works, with a cog on each side; smoke puffs on the beat.
        {
            float shake=6*sinf(tau*S.beat(t)*2)*(t<ROBOTS+3);
            Frame at=Frame{{-730,0,PLANT}}.turn(Z,.0016f*shake);
            art.flat(g,art.plant,at,3.75f,40);
            for(int k=0;k<5;k++){
                float b=S.beat(t)*.5f+k*.4f,u=b-floorf(b);float side=k&1?1:0;
                V p=at.at({(side?250-320.f:120-320.f)*3.75f+90*sinf(3*u+k),(side?520.f:580.f)*3.75f+u*620,-70.f-20*k});
                float grow=ss(0,.2f,u)*(1-ss(.72f,1,u))+.001f;
                art.flat(g,art.puff,Frame{p-Y*120.f*grow*(.8f+u)}.turn(Z,.4f*u),1.5f*grow*(.7f+.8f*u),10);
            }
        }
        for(int r:{0,1}){
            V o=axle(r);
            g.rod({o.x,0,o.z-60},{o.x,o.y+20,o.z-60},30,Paint(0x3a2f35,MATTE,.6f),14);
            g.rod(o-Z*60,o+Z*40,24,Paint(0xb98a3c,BRASS,.35f),16);
            Frame c=Frame{o}.turn(Z,spin(r,t));
            art.flat(g,art.cog,c*Frame{{0,-100*3.0f,0}},3.0f,34);
            Scope k(g,c);
            g.rod({0,0,46},{150,0,46},15,Paint(0x3a2f35,BRASS,.4f),12);g.rod({135,0,40},{135,0,190},14,Paint(0x8a4a24,WOOD,.35f),14);
        }
        // The horse draws its carriage on from the right, until the motorcar takes its place.
        const float like=t0("carriage"),shove=MOTOR+.62f,sent=t0("was sent");
        float in=smooth(sat((t-like+.75f)/1.25f));
        float x=mix(3900.f,1180.f,in);
        float away=sat((t-shove)/.55f);
        float trot=x+away*0;
        float beat=S.beat(t),clop=fabsf(sinf(pi*beat))*(t<like+.6f?1:.25f);
        // horse
        {
            Frame h=Frame{{trot-1180-900,26*clop,LANE}}.turn(Z,.03f*sinf(pi*beat));
            if(t>shove)h.o.x-=away*(2-away)*420;
            float exit=smooth(sat((t-sent+.05f)/.8f));
            if(t>sent-.1f){h=Frame{{-640,118+20*clop,LANE+60}}.turn(Z,.10f*bump(GLUE-.12f,GLUE+.05f,GLUE+.5f,GLUE+1.1f,t)+.02f*sinf(pi*beat)*0);h.o.x-=0*exit;}
            art.flat(g,art.horse,Frame{h.o,-h.x,h.y,-h.z}.turn(Y,0),0.001f,1); // keeps the vertex count
            Frame left=h;left.x=-h.x;left.z=-h.z; // the drawing faces right; the horse walks left
            art.flat(g,art.horse,Frame{h.o,h.x,h.y,h.z}.turn(Y,pi),0.001f,1);
            mirrored(g,art.horse,h,2.35f,18);
        }
        {
            Frame c{{x+60-0*away,150+away*(2-away)*0+8*clop,LANE-30}};
            if(t>shove)c=Frame{{x+60+away*2900,150+260*sinf(pi*away),LANE-60}}.turn(Z,-.5f*away);
            if(t>sent-.1f)c.o.y=-9000;
            mirrored(g,art.carriage,c,2.05f,24);
            wheels(g,art.wheel,c.at({-360,60,40}),c.at({390,60,40}),1.75f,-(c.o.x));
        }
        // the motorcar
        {
            float go=sat((t-MOTOR-.05f)/.95f);
            float cx=mix(4300.f,1050.f,1-powf(1-go,2.2f));
            if(t>sent-.1f)cx=9000;
            float putt=7*sinf(t*52)*(t<sent);
            Frame c{{cx,150+putt*.5f,LANE+40}};
            mirrored(g,art.car,c,2.1f,26);
            wheels(g,art.tyre,c.at({-500,60,44}),c.at({480,60,44}),1.75f,-cx);
        }
        // pasture, or the glue
        bool field=t>sent-.1f&&t<ROBOTS-1;
        float up=field?enter(t,sent-.08f,.4f,.05f):0;
        art.flat(g,art.pasture,Frame{{-560,field?(up-1)*500:-9000,LANE+130}},2.5f,20);
        float drop=enter(t,GLUE-.30f,.32f,.16f);
        art.flat(g,art.glue,Frame{{120,field?(1-drop)*2600+(t<GLUE-.3f?6000:0):-9000,LANE+330}}.turn(Z,-.06f*beatPop(t,GLUE+.02f,1)),2.15f,60);
        // The robots come down on wires and take the cranks.
        for(int r:{0,1}){
            V mark{r?170.f:-1640.f,0,LANE-20};
            flown(g,art.robot,mark,2.35f,ROBOTS-.34f+.12f*r,200,t,26,r?-.3f:.3f);
        }
        flown(g,art.no,{-720,1650,LANE+260},2.6f,t0("keeping you",BOTHER)+.42f,200,t,30,.02f);
        tally(g,t);
    }
    // A cutout turned to face the other way: the same drawing, flipped.
    void mirrored(Mesh& g,int piece,Frame at,float mm,float thick)const{
        size_t v=g.v.size(),i=g.tri.size();
        art.flat(g,piece,Frame{},mm,thick);
        for(size_t k=v;k<g.v.size();k++){
            auto& q=g.v[k];V p=g.f.local(V(q.p.xyz));V n=V{dot(g.f.x,V(q.n.xyz)),dot(g.f.y,V(q.n.xyz)),dot(g.f.z,V(q.n.xyz))};
            p.x=-p.x;n.x=-n.x;q.p.xyz=g.f.at(at.at(p));q.n.xyz=g.f.normal(at.dir(n));
        }
        for(size_t k=i;k+2<g.tri.size();k+=3)std::swap(g.tri[k+1],g.tri[k+2]);
    }

    // ---------------------------------------------------------------- the frame
    float curtain(float t)const{return smooth(sat((t-HOPES+.10f)/1.35f));}
    float duration()const override{return S.duration;}
    int cast()const override{return 8;}
    int shot(float t)override{int i=0;while(i+1<int(shots.size())&&shots[i+1].t<=t+1e-4f)i++;return i;}
    void build(Mesh& g,int part,float t)override{
        const Shot& s=shots[shot(t)];
        if(part==0){if(s.cast&J){Moment m;dressed(g,june,DEBUNKER,t,m);Pose p=june.pose(t);(void)p;}return;}
        if(part<=4){if(s.cast&(2<<(part-1)))dressed(g,men[part-1],HOPEFUL[part-1],t);return;}
        if(part==5){
            Theatre::boards(g);house.arch(g);house.valance(g,t);
            Theatre::legs(g);
            Theatre::footlights(g,.9f*ss(.2f,2.4f,t));
            if(s.wide.width>5200)Theatre::stalls(g,S.beat(t));
        }
        if(part==6)house.curtain(g,t,[&](float q){return curtain(q);});
        if(part==7){
            if(t>HOPES-.5f&&t<NEED-.24f){
                art.flat(g,art.sky,Frame{{0,-120,SKY}},4.75f);
                flown(g,art.title,{0,2120,-300},3.4f,HOPES+.55f,200,t,24);
            }
            if(t>=NEED-.24f&&t<32.3f)sceneOne(g,t);
        }
    }
    Lens lens(float t)override{
        int i=shot(t);const Shot& s=shots[i];
        float end=i+1<int(shots.size())?shots[i+1].t:S.duration;
        float u=sat((t-s.t)/(end-s.t));
        const View& v=aspect>1?s.wide:s.tall;
        Lens l;
        float width=v.width*(1-v.push*u);
        float far=(aspect>1?1.75f:3.1f)*width;
        far=std::max(far,1900.f);
        l.target=v.at;l.eye=v.at+far*V{sinf(v.yaw)*cosf(v.pitch),sinf(v.pitch),cosf(v.yaw)*cosf(v.pitch)};
        l.width=width;l.focus=far;l.aperture=s.iris>0?s.iris:(width<1600?26:width<3000?16:9);
        return l;
    }
    Light light(float t,const Lens& lens)override{
        Rig r;
        float open=curtain(t);
        V at=june.mark(t).at;
        bool solo=t<HOPES;
        if(solo){
            float on=t>LADIES-.30f?1:0;
            r.follow({-1500,4700,6600},at+Y*860,760,V{1.70f,1.46f,1.16f}*on,.5f,.03f,2300);
            float feet=.9f*ss(.2f,2.4f,t);
            r.spot({0,-260,2150},{0,1500,400},64,24,V{.62f,.27f,.10f}*feet,2300,0,.5f,.4f);
            r.spot({0,4300,3600},{0,1700,560},40,26,V{.10f,.06f,.07f}*(.35f+.65f*ss(0,2.5f,t)),0,0,.4f,.2f);
        }else{
            const Shot& s=shots[shot(t)];
            V c=lens.target;float span=std::clamp(s.wide.width*.80f,1900.f,4600.f);
            r.follow({-1700,4900,6400},{c.x*.6f,1000,c.z*.5f+100},2500,V{1.34f,1.17f,.95f}*(.3f+.7f*open),.10f,.25f,span);
            r.spot({0,-260,2250},{0,1300,100},64,24,V{.42f,.24f,.12f},3000,0,.5f,.3f);
            r.spot({0,3300,-250},{0,1500,SKY},58,24,V{.95f,.88f,.80f}*open,2600,0,.6f,.1f);   // the backcloth
            r.spot({2900,3700,-1000},{200,900,200},24,14,V{2.2f,1.25f,.66f}*open,3600,.5f,.2f);
            r.spot({-2900,3700,-1000},{-200,900,200},24,14,V{.75f,1.05f,1.9f}*open,3600,.5f,.2f);
            r.spot({at.x-700,4300,5200},at+Y*950,8.0f,2.2f,V{.55f,.47f,.36f},0,.4f,.2f);          // her follow spot
        }
        r.light.skyRGB=solo?V{.035f,.03f,.045f}:V{.15f,.14f,.17f};
        r.light.rimRGB=solo?V{.25f,.16f,.12f}:V{.5f,.38f,.28f};
        r.air(solo?.0000060f:.0000026f,t);
        return r.light;
    }
};
} // namespace jf::numbers
