#pragma once
// No. 07, Hopes and Copes: a Victorian comic operetta in a real theatre. The Debunker (June) answers four Hopefuls
// (Felix, four times over). hopes-art.hpp is every drawing and every word on stage; hopes-sets.hpp is what the scenery
// does; this file is who stands where, what they play, where the lens is and how it is lit.
//
// Stage: x is screen right, z towards the house. Cues hang on sung words, never on bare seconds.
#include "hopes-sets.hpp"

namespace jf::numbers {
const Arm ASIDE_UP{{.56f,-.24f,.50f},{-.40f,.14f,.90f},{.88f,.10f,.40f},{.60f,-.80f,.0f},GRIP};  // a thing held up beside the head, so the face stays clear
const Arm SHOWN{{.76f,.0f,.46f},{-.30f,.14f,.94f},{.92f,.10f,.30f},{.60f,-.80f,.0f},GRIP};    // the same, shown to the house at arm's length
struct View {V at;float width;float yaw=0,pitch=.04f,push=0;}; // what the lens holds: centre, width in mm, angles, how far it creeps in
struct Shot {float t;int cast;View wide,tall;float iris=0;};    // cast: bit 0 June, bits 1 to 4 the men
enum {NONE=0,J=1,M0=2,M1=4,M2=8,M3=16,MEN=30,ALL=31};
// The lighting state from a moment on, faded in over `fade` seconds.
struct State {float t,fade;V key,cloth,foot,right,left,sky;float spot,haze,spill=.25f;};

struct Hopes:HopesSets,Show {
    Part june{JUNE,S,S.voice("lead"),1.f};
    vector<Part> men;
    vector<Shot> shots;
    vector<State> states;
    const V HOUSE{0,1500,6500};
    Outfit bare[4],coda=DEBUNKER;       // the same clothes, hats off

    Hopes(){
        for(int i=0;i<4;i++){men.emplace_back(FELIX,S,S.voice("choir"),2.3f+i*1.9f);men[i].late=.02f*((i*3)%4);bare[i]=HOPEFUL[i];bare[i].hat=false;}
        coda.hat=false;
        const float spoken=S.voice("spoken"),lead=S.voice("lead"),choir=S.voice("choir");
        june.singing={P{0,spoken},P{NEED-1,lead},P{NEVER-.3f,choir}};
        // Everyone sings the finale; the young man speaks for all of them afterwards.
        june.singing.insert(june.singing.begin()+2,{P{FAVOR-.2f,choir},P{NO1-.1f,lead},P{FINALE-.3f,choir},P{CODA-1,lead}});
        men[1].singing={P{0,choir},P{CODA-1,spoken},P{NEVER-.3f,choir}};
        intro();verseOne();verseTwo();verseThree();verseFour();chorusLine();questions();alone();finish();after();lamps();
        std::stable_sort(shots.begin(),shots.end(),[](auto& a,auto& b){return a.t<b.t;});
        vector<float> views;for(auto& s:shots)views.push_back(s.t-.0101f);
        for(auto* p:company())p->settleCuts(views);
    }
    vector<Part*> company(){vector<Part*> v{&june};for(auto& m:men)v.push_back(&m);return v;}
    template<class F> void each(F f){for(int i=0;i<4;i++)f(men[i],i);}
    V faceOf(const Part& p,float t)const{V a=p.mark(t).at;return a+V{0,p.role==JUNE?1330.f:1400.f,60};}
    void shoot(float t,int cast,View wide,View tall,float iris=0){shots.push_back({t,cast,wide,tall,iris});}
    // Everyone finds the house on the first frame of a verse.
    void setMen(float t,const V (&spot)[4],const float (&yaw)[4]){each([&](Part& m,int i){m.place(t,spot[i],yaw[i]);});}

    // ================================================================ the opening
    void intro(){
        shoot(0,J,{{0,1720,900},6900,0,.02f,.07f},{{0,1650,900},3500,0,.02f,.07f});
        shoot(LADIES-.30f,J,{{0,930,900},3300,0,.03f,.04f},{{0,1010,900},1750,0,.03f,.04f});
        shoot(REASONS-.10f,J,{{20,1300,900},1300,-.10f,.02f,.08f},{{0,1240,900},960,-.10f,.02f,.06f});
        shoot(HOPES-.16f,ALL,{{0,1350,500},5600,0,.03f,.05f},{{0,1500,500},3500,0,.03f,.05f});
        shoot(COPES-.12f,MEN,{{0,1040,150},3000,0,.02f,.03f},{{0,1190,150},2800,0,.02f,.03f});
        june.place(-1,{0,0,900},0);
        june.at(0).arms(HIP).face(SMUG).head(-.06f,.12f,.05f).look(HOUSE).over(.1f);
        june.at(LADIES).arms(WELCOME).face(BEAM).spine(.02f,0,0,.25f).head(-.05f,0,0).over(.50f);
        june.at(REASONS).right(WAG).left(HIP).face(SLY).spine(.10f,-.05f,.08f,.1f).head(.06f,.10f,-.10f).over(.5f);
        june.at(t0("superintelligent")).right(ALOFT).face(ARCH).spine(-.02f,.02f,0,.3f).head(-.14f,-.10f,.06f).look({-900,2100,3500}).over(.6f);
        june.at(t0("would surely")).arms(CLASP).face(TENDER).spine(.03f,.05f,-.04f,.1f).head(.02f,.06f,.16f).look(HOUSE).over(.55f);
        june.at(t0("keep us")).arms(SHRUG).face(SLY).head(.03f,-.08f,-.08f).over(.5f);
        june.at(HOPES-.08f).left(ALOFT).right(HIP).face(BEAM).spine(-.04f,.06f,.16f,.35f).hips({-10,0,0},.12f,-.04f).head(-.10f,.32f,.06f).over(.42f,.08f);
        june.go(HOPES+.35f,HOPES+2.05f,{1500,0,820},-.35f);
        june.at(COPES-.1f).right(WELCOME).left(HIP).face(SMUG).head(0,-.3f,-.05f).over(.45f);
        each([&](Part& m,int i){
            m.place(-1,{-1080+720.f*i,0,120.f-60*((i==1)||(i==2))},.10f*(1.5f-i));
            m.at(0).arms(HEARTS).face(HOPE).head(-.03f,0,.05f*(i&1?1:-1)).look(HOUSE).over(.1f);
            m.at(COPES).right(ALOFT).left(HIP).face(BEAM).spine(-.03f,0,0,.35f).head(-.10f,0,.04f*(1.5f-i)).over(.36f,.10f);
            m.feel(COPES-.3f,1);
        });
        june.feel(LADIES,.5f);june.feel(REASONS,.25f);june.feel(HOPES,.8f);
    }

    // ================================================================ one: "it will need us"
    void verseOne(){
        const float turn=t0("run the"),line2=t0("it'll need you"),built=t0("and once"),you=t0("keeping you",BOTHER);
        shoot(NEED-.22f,MEN,{{-720,1290,-200},4900,.04f,.03f,.05f},{{-720,1400,-200},2900,.04f,.03f,.04f});
        shoot(line2-.12f,J,{{1060,930,200},3300,-.06f,.03f,.05f},{{1000,1040,200},2000,-.06f,.03f,.04f});
        shoot(CHANCE-.10f,J,{{1230,1290,760},1200,-.12f,.02f,.05f},{{1240,1230,760},900,-.12f,.02f,.05f});
        shoot(MOTOR-.12f,J,{{640,900,-200},4300,.05f,.03f,.03f},{{1050,1080,-200},3100,.05f,.03f,.03f});
        shoot(SENT-.10f,NONE,{{-500,780,LANE},2700,.04f,.03f,.04f},{{-500,840,LANE},1750,.04f,.03f,.04f});
        shoot(built-.12f,ALL,{{-420,1240,-100},4900,.03f,.03f,.05f},{{-700,1300,-100},2950,.03f,.03f,.04f});
        shoot(BOTHER-.10f,ALL,{{330,1040,300},3300,-.05f,.03f,.05f},{{330,1080,300},2150,-.05f,.03f,.05f});
        shoot(TALLY1,NONE,{{BOARD_X,1180,240},1500,-.20f,.02f,.06f},{{BOARD_X,1180,240},1080,-.20f,.02f,.06f});
        setMen(NEED-.24f,{{-1800,0,-330},{-1010,0,280},{-450,0,280},{340,0,-330}},{.75f,.12f,-.12f,-.75f});
        each([&](Part& m,int i){
            bool crank=i==0||i==3;
            m.feel(NEED-.2f,1);
            m.at(NEED-.2f).arms(crank?Arms(HIP):CLASP).face(HOPE).spine(crank?.16f:.02f,0,0,.1f).head(0,crank?(i?.55f:-.55f):0,0).look(HOUSE).over(.3f);
            if(crank){int h=i==3;m.holds.push_back({h,NEED-.4f,line2+2,[this,h](float t){return handle(h,t,h);},GRIP,.001f});}
            else{
                m.at(turn-.1f).right(i==1?HEART:WELCOME).left(i==1?WELCOME:HEART).face(DELIGHT).over(.4f);
                m.at(PLANTS()).left(i==1?HIGH:VEE).right(i==1?VEE:HIGH).face(BEAM).spine(-.05f,0,0,.4f).head(-.10f,0,0).over(.38f,.09f);
            }
        });
        // By the last line they have been talked away from the cranks.
        const V spot[4]={{-1500,0,240},{-1010,0,330},{-460,0,330},{40,0,240}};
        each([&](Part& m,int i){
            m.place(built-.13f,spot[i],.16f);
            m.at(built-.3f).arms(CLASP).face(HOPE).spine(.02f,0,0,0).head(0,0,.05f*(i&1?1:-1)).look({600,2500,300}).over(.1f);
            m.at(ROBOTS+.02f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.12f,0,0,.2f).head(-.10f,0,0).look({i<2?-1880.f:420.f,1300,-400}).over(.26f,.12f);
            m.at(BOTHER).arms(i&1?SHRUG:HEART).face(PLEAD).spine(.06f,0,0,-.1f).head(.02f,0,.10f*(i&1?1:-1)).look({1000,1300,760}).over(.5f);
            m.at(you).arms(DOWN).face(SORROW).spine(.14f,0,0,-.3f).head(.26f,0,.10f*(i&1?1:-1)).shoulders(-12,-12).free().over(.6f,.02f);
        });
        june.place(line2-.14f,{1900,0,740},-.8f);
        june.go(line2-.12f,line2+1.1f,{1230,0,760},-.18f);
        june.feel(NEED,.9f);
        june.at(line2-.1f).arms(DOWN).left(HIP).face(SLY).spine(0,0,0,.2f).head(-.02f,-.2f,0).look({-600,1300,300}).over(.2f);
        june.at(LIKE).left(WELCOME).right(HIP).face(DELIGHT).spine(0,.05f,.14f,.2f).head(-.02f,.18f,.05f).look({2000,1300,LANE}).over(.45f);
        june.at(HORSES).left(HIP).right(ASIDE_UP).face(ARCH).spine(0,0,-.10f,.2f).head(.02f,-.05f,-.10f).look(HOUSE).over(.35f);
        june.at(CHANCE).right(WAG).left(HIP).face(SCOLD).spine(.08f,-.03f,-.04f,.1f).head(.05f,-.05f,.05f).look(HOUSE).over(.32f,.08f);
        june.at(t0("chance",CHANCE)).right(STOPIT).face(SMUG).head(-.05f,.05f,-.08f).over(.28f,.1f);
        june.go(MOTOR-.4f,MOTOR+.7f,{2060,0,800},-.45f);
        june.at(MOTOR).left(HIP).right({{.62f,.05f,.62f},{.55f,.10f,.80f},{.1f,1,0},{.5f,-.8f,-.1f},POINT}).face(DELIGHT).spine(0,0,-.16f,.2f).head(0,-.28f,.05f).look({900,900,LANE}).over(.45f);
        june.place(built-.13f,{1500,0,780},-.3f);
        june.at(built-.3f).arms(HIP).face(SLY).spine(0,0,-.05f,.2f).head(0,-.15f,.05f).look({-700,1800,-400}).over(.1f);
        june.go(built+.1f,built+1.5f,{1010,0,780},-.24f);
        june.at(ROBOTS-.1f).right(ALOFT).left(HIP).face(BEAM).over(.35f,.1f);
        june.at(BOTHER).right(WAG).left(HIP).face(ARCH).spine(.05f,0,-.12f,.1f).head(.03f,-.2f,.04f).look({-300,1300,300}).over(.35f);
        june.at(you).right(OFFER).face(SMUG).spine(0,0,0,.2f).head(-.04f,0,-.08f).look(HOUSE).over(.4f);
    }
    float PLANTS()const{return t0("power plants");}

    const V GLASS{500,690,30},GLASS_ARM{-225,-205,0};   // the magnifying glass over the small print, and hand to glass

    // ================================================================ two: "it will trade with us"
    void verseTwo(){
        const float nations=t0("nations"),profit=t0("profit too"),survive=t0("survive"),farm=t0("farmland"),alive=t0("alive");
        shoot(TRADE-.14f,MEN,{{-60,1090,-200},4900,.03f,.04f,.05f},{{-560,1220,-200},2750,.03f,.04f,.05f});
        shoot(EXPERTS-.10f,M2,{{-140,1190,-100},3300,.06f,.03f,.05f},{{-90,1230,-100},2500,.06f,.03f,.05f});
        shoot(RULE-.10f,J,{{560,1230,100},2700,-.05f,.03f,.05f},{{560,1200,100},2350,-.05f,.03f,.05f});
        shoot(PRINT-.14f,J,{{380,690,50},1480,-.04f,.03f,.10f},{{560,1010,50},2150,-.04f,.03f,.06f});
        shoot(TAKE-.45f,M0|M1|J,{{120,1000,-250},5000,.02f,.04f,.03f},{{180,1200,-250},3000,.02f,.04f,.03f});
        shoot(BURN-.10f,MEN,{{-300,1330,240},3000,0,.02f,.05f},{{-300,1420,240},2650,0,.02f,.05f});
        shoot(SPEND-.10f,J|MEN,{{150,1180,-200},4850,-.02f,.03f,.05f},{{130,1240,-200},4600,-.02f,.03f,.05f});
        // Two on the island, two across the water: good morning, good morning.
        setMen(TRADE-.15f,{{-1700,0,-120},{-1130,0,-120},{560,0,-120},{1120,0,-120}},{.45f,.45f,-.45f,-.45f});
        each([&](Part& m,int i){
            float s=i<2?1:-1;
            m.at(TRADE-.3f).arms(CLASP).face(HOPE).spine(0,0,0,.2f).head(0,0,0).shoulders(0,0).look({s*900,1350,-100}).over(.1f);
            m.at(t0("trade with")).left(s>0?OFFER:HIP).right(s>0?HIP:OFFER).face(BEAM).over(.4f);
            m.at(nations-.05f).left(s>0?HEART:DOWN).right(s>0?DOWN:HEART).face(DELIGHT).spine(.42f,0,0,-.1f).head(.12f,0,0).over(.38f,.03f);
            m.at(nations+.55f).spine(0,0,0,.3f).head(-.05f,0,0).face(BEAM).look(HOUSE).over(.4f);
        });
        // The economist and his pointer.
        men[2].place(EXPERTS-.11f,{-1040,0,60},.22f);
        men[2].at(EXPERTS-.2f).left({{.52f,.20f,.56f},{.40f,.40f,.82f},{.3f,.6f,-.4f},{.6f,-.8f,0},GRIP}).right(HIP).face(SMUG).spine(0,0,.10f,.3f).head(-.04f,.12f,0).look(HOUSE).over(.1f);
        men[2].at(profit-.05f).left({{.62f,-.02f,.60f},{.50f,.08f,.86f},{.3f,.8f,-.2f},{.6f,-.8f,0},GRIP}).face(BEAM).spine(.05f,0,.14f,.3f).head(-.06f,.05f,-.06f).over(.3f,.12f);
        june.place(RULE-.12f,{1270,0,170},-.30f);
        june.feel(TRADE,.8f);
        june.at(RULE-.3f).left(HIP).right(HOLDUP).face(ARCH).spine(0,0,-.05f,.2f).head(0,-.12f,.05f).look({POSTER_X,1300,-100}).over(.1f);
        june.at(survive-.05f).face(SLY).spine(.06f,0,0,.1f).head(.03f,0,-.08f).look(HOUSE).over(.4f);
        june.place(PRINT-.15f,{1090,0,190},-.62f);
        // The glass comes down on the last two words of the small print.
        june.holds.push_back({1,PRINT-.15f,TAKE-.46f,[this](float t){float u=smooth(sat((t-PRINT+.1f)/.5f));return fist(GLASS-GLASS_ARM+V{30*(1-u),150*(1-u),0},unit(GLASS_ARM),unit(V{-.3f,.1f,-.9f}),1);},GRIP,.001f});
        june.at(PRINT-.4f).right({{.30f,-.32f,.70f},{-.30f,-.20f,.92f},{.85f,.0f,.40f},{.7f,-.7f,-.1f},GRIP}).left(HIP).face(ARCH).spine(.30f,.0f,-.10f,0).head(.22f,-.1f,0).look({480,690,-60}).over(.1f);
        // "Won't simply take your country…"
        men[0].place(TAKE-.46f,{-1680,0,-120},.2f);men[1].place(TAKE-.46f,{-1090,0,-120},.2f);
        for(int i:{0,1}){
            auto& m=men[i];
            m.at(TAKE-.6f).arms(HIP).face(BEAM).spine(0,0,0,.3f).head(-.05f,0,0).look(HOUSE).over(.1f);
            m.at(TAKE-.05f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.12f,0,0,.2f).look({-400,700,-200}).over(.24f,.12f);
            m.go(COUNTRY+.15f,COUNTRY+1.75f,{-1680+i*590.f+1500,0,-60},1.0f);
            m.at(COUNTRY+.10f).arms(with(AHEAD,SPRAY)).face(SHOCK).spine(.18f,0,0,.1f).head(-.08f,0,0).look({1500,900,-300}).over(.35f);
            m.at(farm+.55f).arms(ALOFT).face(PLEAD).over(.4f);
        }
        june.place(TAKE-.46f,{2120,0,560},-.5f);
        june.at(TAKE-.6f).arms(HIP).face(SMUG).spine(0,0,0,.2f).head(0,-.2f,.06f).look({-300,1000,-200}).over(.1f);
        june.at(farm).right(SHRUG).left(SHRUG).face(ARCH).head(0,-.05f,-.10f).look(HOUSE).over(.45f);
        // One bright bulb each, and a cold wind.
        setMen(BURN-.11f,{{bulbX(0,BURN),0,200},{bulbX(1,BURN),0,200},{bulbX(2,BURN),0,200},{bulbX(3,BURN),0,200}},{.10f,.04f,-.04f,-.10f});
        setMen(SPEND-.11f,{{bulbX(0,SPEND),0,200},{bulbX(1,SPEND),0,200},{bulbX(2,SPEND),0,200},{bulbX(3,SPEND),0,200}},{.16f,.12f,.08f,.04f});
        each([&](Part& m,int i){
            m.at(BURN-.3f).arms(DOWN).face(CALM).spine(0,0,0,0).head(0,0,0).look(HOUSE).over(.1f);
            m.at(BURN+.10f+.10f*i).arms(with(OFFER,OPEN)).face(DELIGHT).head(-.24f,0,.05f).look({bulbX(i,BURN)+40,2100,420}).over(.4f);
            m.at(t0("nonstop")+.1f).arms(SELFHUG).face(TENDER).spine(.06f,0,0,-.15f).head(.02f,0,.12f*(i&1?1:-1)).shoulders(16,16).look(HOUSE).over(.45f);
            m.at(THOSE+.09f*i).arms(with(OFFER,SPRAY)).face(SHOCK).spine(-.05f,0,0,.1f).shoulders(0,0).head(-.22f,0,0).look({bulbX(i,SPEND)+40,2100,420}).over(.26f,.10f);
            m.at(BETTER+.05f*i).arms(DOWN).face(WORRY).spine(.05f,0,-.30f,-.1f).head(-.05f,-.42f,0).look({700,1200,-700}).over(.5f);
        });
        (void)alive;
        june.place(SPEND-.11f,{1640,0,420},-.34f);
        june.holds.push_back({1,SPEND+.10f,THOSE+.55f,[this](float t){V o=leverGrip(t)+Z*60;return fist(o,V{0,.30f,1},unit(o-V{1480,1030,470}),1);},GRIP,.38f});
        june.at(SPEND-.3f).left(HIP).right(OFFER).face(SLY).spine(0,0,0,.2f).head(0,-.1f,.06f).look(HOUSE).over(.1f);
        june.at(THOSE-.10f).face(SCOLD).spine(.16f,-.06f,-.10f,0).head(.05f,-.1f,0).look({1100,850,560}).over(.28f,.08f);
        june.at(BETTER-.1f).right({{.62f,.38f,.44f},{.60f,.62f,.40f},{.2f,-.4f,-.9f},{.6f,-.7f,-.2f},OPEN}).face(DELIGHT).spine(-.03f,0,-.14f,.3f).head(-.10f,-.3f,.04f).look({640,1400,-700}).over(.45f,.08f);
        june.at(THRIVE-.05f).face(SMUG).head(-.03f,-.02f,-.08f).look(HOUSE).over(.4f);
    }

    // ================================================================ three: "it will keep us as pets"
    void verseThree(){
        const float cats=t0("cats"),couch=t0("couch"),buy=t0("we'd buy"),mind=t0("mind",STAR);
        shoot(PETS-.12f,MEN,{{-700,980,250},3050,0,.03f,.05f},{{-700,1060,250},2350,0,.03f,.05f});
        shoot(DOG-.62f,J|MEN,{{390,1020,0},4400,-.03f,.03f,.05f},{{1050,1090,0},2750,-.03f,.03f,.05f});
        shoot(MUDDY-.12f,J,{{330,900,-150},3900,.02f,.03f,.05f},{{380,960,-150},3500,.02f,.03f,.05f});
        shoot(BEST-.12f,J,{{120,1300,800},1450,.08f,.0f,.05f},{{80,1290,800},1060,.08f,.0f,.05f});
        shoot(STAR-.12f,J|MEN,{{40,1120,200},4100,.0f,.0f,.06f},{{20,1260,200},2500,.0f,.0f,.06f});
        // Four grown men in a basket.
        setMen(PETS-.13f,{{-1440,0,130},{-950,0,90},{-450,0,90},{40,0,130}},{.10f,.04f,-.04f,-.10f});
        each([&](Part& m,int i){
            float s=i&1?1:-1;
            m.at(PETS-.3f).arms(PAW).face(HOPE).spine(.10f,0,0,0).head(-.06f,0,.14f*s).shoulders(10,10).look(HOUSE).over(.1f);
            m.at(t0("pets")-.05f).face(BEAM).head(-.08f,0,-.16f*s).over(.3f,.1f);
            // One washes an ear, one bats at a string.
            m.at(cats-.15f).right(i==1?Arm{{.10f,.42f,.40f},{-.30f,.40f,.50f},{.5f,.7f,.2f},{.9f,-.4f,0},fingers(.62f,.68f,.74f,.80f,.02f,V{.3f,-.6f,.6f})}:PAW)
                .left(i==2?Arm{{.16f,.16f,.62f},{.05f,.10f,.95f},{0,.95f,-.1f},{.6f,-.8f,0},fingers(.62f,.68f,.74f,.80f,.02f,V{.3f,-.6f,.6f})}:PAW).face(BEAM).head(-.04f,0,.18f*s).over(.32f,.1f);
            m.at(DOG-.3f).arms(PAW).face(HOPE).head(0,.20f,.06f*s).look({790,700,620}).over(.4f);
            m.at(WOLF+.1f).face(WORRY).look({1880,700,520}).over(.3f);
            m.at(IMPROVED).face(SHOCK).head(-.02f,.3f,0).look({1850,800,560}).over(.3f,.08f);
            m.at(BEST-.05f).face(PLEAD).head(.03f,.12f,.12f*s).look({600,1300,800}).over(.2f);
            m.at(mind).face(SORROW).spine(.20f,0,0,-.25f).head(.22f,0,.12f*s).shoulders(-10,-10).free().over(.8f,.02f);
        });
        june.place(DOG-.63f,{1300,0,250},-.18f);
        june.feel(PETS,.85f);
        june.at(DOG-.9f).arms(HIP).face(SLY).spine(0,0,0,.2f).head(0,-.15f,.04f).look({-500,1200,300}).over(.1f);
        june.at(DOG-.05f).right(ASIDE_UP).left(HIP).face(DELIGHT).spine(0,0,-.10f,.2f).head(.05f,-.2f,.06f).look({790,600,620}).over(.35f,.08f);
        june.at(WOLF-.15f).left(with(STOPIT,FLAT)).right(HIP).face(SCOLD).spine(-.02f,0,.18f,.2f).head(0,.3f,-.04f).look({1880,700,520}).over(.3f,.08f);
        june.at(IMPROVED-.05f).left({{.70f,-.05f,.42f},{.72f,.25f,.55f},{.1f,-.92f,.3f},{.3f,-.95f,-.3f},OPEN}).face(BEAM).spine(0,.04f,.14f,.3f).head(-.03f,.12f,.08f).look(HOUSE).over(.36f,.09f);
        june.place(MUDDY-.13f,{1580,0,420},-.38f);
        june.at(MUDDY-.3f).right({{.50f,-.30f,.62f},{.45f,-.12f,.88f},{.1f,1,.1f},{.5f,-.8f,-.1f},POINT}).left(HIP).face(SCOLD).spine(.10f,0,-.12f,.1f).head(.08f,-.25f,0).look({0,400,-150}).over(.1f);
        june.at(couch-.05f).arms(SHRUG).face(ARCH).head(-.02f,0,-.10f).look(HOUSE).over(.4f);
        june.at(buy+.25f).right(WELCOME).left(HIP).face(BEAM).spine(-.02f,0,-.08f,.3f).head(-.05f,-.12f,.06f).look({300,900,-100}).over(.4f,.08f);
        june.place(BEST-.13f,{120,0,800},.05f);
        june.at(BEST-.3f).right(WAG).left(HIP).face(SLY).spine(.12f,0,.03f,.1f).head(.05f,-.12f,.08f).look({-600,1330,2600}).over(.1f);
        june.at(t0("best of")).right(HEART).left(HEART).face(ARCH).head(0,.10f,-.12f).look(HOUSE).over(.45f);
        june.place(STAR-.13f,{760,0,760},-.08f);
        june.at(STAR-.10f).arms(ALOFT).face(BEAM).spine(-.06f,0,0,.4f).head(-.14f,0,0).look({0,2300,4200}).over(.6f,.09f);
        june.at(t0("need",mind)).arms(SHRUG).face(SMUG).spine(0,0,0,.1f).head(.02f,-.10f,-.10f).look(HOUSE).over(.45f);
    }

    // ================================================================ four: "it will leave us Earth"
    void verseFour(){
        const float percent=t0("percent"),planets=t0("planets"),please=t0("please"),palace=t0("palace"),see=t0("and see");
        shoot(LEAVE-.10f,MEN,{{-640,1230,150},4100,.02f,.03f,.05f},{{-800,1330,150},3050,.02f,.03f,.05f});
        shoot(TINY-.10f,J,{{640,1230,-100},3400,-.04f,.03f,.05f},{{840,1240,-100},2150,-.04f,.03f,.05f});
        shoot(START-.16f,J|M0|M1,{{-280,1090,250},3000,.0f,.03f,.05f},{{-350,1190,250},2500,.0f,.03f,.05f});
        shoot(ASK-.12f,MEN|J,{{160,1160,-50},4700,.03f,.03f,.05f},{{70,1220,-50},4350,.03f,.03f,.05f});
        shoot(ANTS-.10f,J,{{440,890,-150},3900,.0f,.03f,.05f},{{470,980,-150},3650,.0f,.03f,.05f});
        // One hugs the world; the others wave the rest of it away.
        setMen(LEAVE-.11f,{{-1350,0,220},{-290,0,220},{300,0,60},{-1980,0,60}},{.55f,-.55f,-.12f,.12f});
        each([&](Part& m,int i){
            bool hug=i<2;
            m.at(LEAVE-.31f).shoulders(0,0).over(.1f);
            m.at(LEAVE-.3f).arms(CLASP).face(HOPE).spine(0,0,0,.1f).head(0,0,0).look(HOUSE).over(.1f);
            if(hug)m.holds.push_back({i?1:0,LEAVE+.30f,ASK-.3f,[i](float){V o=globe();return Frame::look(o+V{i?265.f:-265.f,-150,150},unit(V{i?-.55f:.55f,.10f,.75f}),unit(V{i?.75f:-.75f,-.45f,.35f}));},FLAT,.45f});
            m.at(t0("leave us")).left(hug?(i?DOWN:OFFER):HEART).right(hug?(i?OFFER:DOWN):HEART).face(hug?TENDER:HOPE).spine(hug?.10f:0,0,0,0).head(.03f,0,hug?(i?-.16f:.16f):0).look(hug?globe()+V{0,100,100}:HOUSE).over(.4f);
            if(!hug)m.at(SPACE-.45f).left(i==2?VEE:ALOFT).right(i==2?ALOFT:VEE).face(BEAM).spine(-.06f,0,0,.4f).head(-.16f,0,0).look({i==2?900.f:-1900.f,2600,500}).over(.5f,.08f);
            else m.at(SPACE).face(BEAM).look(HOUSE).over(.3f);
        });
        for(int i:{0,1}){
            men[i].at(START-.02f).face(SHOCK).spine(-.10f,0,0,.1f).head(-.05f,0,0).look(globe()+V{0,500,60}).over(.24f,.12f);
        }
        june.feel(LEAVE,.8f);
        june.place(TINY-.12f,{1560,0,500},-.30f);
        june.at(TINY-.3f).right({{.20f,.26f,.62f},{-.10f,.82f,.40f},{.6f,.2f,-.5f},{.6f,-.8f,0},PINCH}).left(HIP).face(SLY).spine(.05f,0,-.04f,.1f).head(.04f,-.05f,.08f).look(HOUSE).over(.1f);
        june.at(percent+.1f).right({{.66f,-.02f,.50f},{.62f,.16f,.66f},{.1f,.9f,.1f},{.4f,-.9f,-.2f},POINT}).face(ARCH).spine(0,0,-.14f,.2f).head(0,-.25f,.04f).look({650,1200,-300}).over(.4f);
        june.at(planets+.1f).face(DELIGHT).look(HOUSE).head(-.02f,0,-.08f).over(.35f);
        june.place(START-.17f,{620,0,520},-.42f);
        june.at(START-.3f).right(AHEAD).left(HIP).face(SCOLD).spine(.08f,0,-.20f,.1f).head(0,-.2f,0).look(globe()).over(.1f);
        june.at(START+.45f).face(SMUG).right(OFFER).head(-.02f,-.1f,-.08f).look(HOUSE).over(.35f);
        // Cap in hand to the fifty-billionaire.
        setMen(ASK-.13f,{{-1290,0,180},{-830,0,90},{-370,0,180},{-1750,0,60}},{.95f,.95f,.85f,.95f});
        each([&](Part& m,int i){
            m.at(ASK-.3f).arms(CLASP).face(HOPE).spine(.10f,0,0,0).head(-.05f,0,0).look({820,1700,-150}).over(.1f);
            m.at(MILLION-.1f+.05f*i).arms(i&1?Arms(OFFER):CLASP).face(PLEAD).spine(.22f,0,0,0).head(-.12f,0,.08f).look({820,1700,-150}).over(.4f);
            m.at(please).arms(CLASP).face(PLEAD).spine(.42f,0,0,-.1f).head(-.10f,0,.10f).over(.4f,.04f);
        });
        june.place(ASK-.13f,{1850,0,620},-.40f);
        june.at(ASK-.3f).left(HIP).right({{.60f,.05f,.62f},{.55f,.12f,.80f},{.1f,1,0},{.5f,-.8f,-.1f},OPEN}).face(ARCH).spine(0,0,-.10f,.2f).head(0,-.12f,.05f).look(HOUSE).over(.1f);
        june.at(MILLION).left(HIP).right(SHRUG).face(SLY).head(.02f,-.05f,-.10f).over(.4f);
        june.place(ANTS-.11f,{1660,0,560},-.30f);
        june.at(ANTS-.3f).right({{.22f,-.22f,.66f},{-.05f,.55f,.80f},{.5f,.5f,-.3f},{.6f,-.8f,0},PINCH}).left(HIP).face(TENDER).spine(.08f,0,-.06f,0).head(.06f,-.1f,.12f).look({-300,500,-200}).over(.1f);
        june.at(palace).right(WELCOME).face(DELIGHT).spine(0,0,-.10f,.2f).head(0,-.18f,.05f).over(.4f);
        june.at(see).arms(HIP).face(SLY).spine(.04f,0,0,.1f).head(0,-.2f,.04f).look({820,1500,-100}).over(.35f);
        june.at(AGREES).arms(SHRUG).face(SMUG).head(-.03f,.05f,-.10f).look(HOUSE).over(.35f);
    }

    // ================================================================ the chorus
    static constexpr float LINE[4]={-1720,-860,860,1720};
    // Both arms up, for a man in a line with the others: straight up beside the man next to him, wide on the side with room.
    static Arms up(int i){return i%2?Arms(VEE,HIGH):Arms(HIGH,VEE);}
    static Arms out(int i){return i%2?Arms(WELCOME,OFFER):Arms(OFFER,WELCOME);} // and both arms out to us
    const V KICK{150,-430,560};         // the foot from the hip: a long leg, a little to the outside
    void kicks(Part& m,int i,float from,float to){
        // One leg up on every other beat, the whole line together.
        int b0=int(ceilf(S.beat(from)));if(b0&1)b0++;
        int n=0;
        for(int b=b0;S.time(b+1)<to;b+=2,n++){
            int leg=(n+(i>1))&1;
            m.at(S.time(b)-.29f).kick(leg,KICK).over(.36f,0);
            m.at(S.time(b)+.09f).stand().over(.36f,0);
        }
    }
    void chorusLine(){
        const float copes=t0("and copes",80),never=t0("never meet"),reason=t0("reason",87),things=t0("things",FAVOR);
        shoot(SWEET-.12f,ALL,{{0,1330,0},5400,0,.03f,.06f},{{0,1420,0},4200,0,.03f,.06f});
        shoot(LETTER-.10f,J,{{420,1080,100},3600,-.03f,.03f,.05f},{{70,1260,100},3150,-.03f,.03f,.05f});
        shoot(HUNT-.10f,MEN,{{0,1110,300},3300,.0f,.03f,.05f},{{0,1170,300},3100,.0f,.03f,.05f});
        shoot(YOURE-.10f,J|M1|M2,{{160,1190,500},2450,-.03f,.02f,.05f},{{160,1190,500},2050,-.03f,.02f,.05f});
        shoot(FAVOR-.12f,ALL,{{0,1250,100},4700,0,.03f,.08f},{{0,1360,100},4200,0,.03f,.08f});
        shoot(NO1-.13f,ALL,{{0,1230,300},4700,0,.02f,0},{{0,1260,300},4100,0,.02f,0});
        setMen(SWEET-.13f,{{LINE[0],0,60},{LINE[1],0,120},{LINE[2],0,120},{LINE[3],0,60}},{.08f,.04f,-.04f,-.08f});
        each([&](Part& m,int i){
            float s=i<2?1:-1;
            m.at(SWEET-.3f).left(s>0?HIP:VEE).right(s>0?VEE:HIP).face(BEAM).spine(-.03f,0,0,.3f).head(-.05f,0,0).look(HOUSE).over(.1f);
            m.at(copes).left(s>0?VEE:HIP).right(s>0?HIP:VEE).over(.35f,.08f);
            m.at(t0("so sweet")).arms(HEARTS).face(DELIGHT).head(-.02f,0,.12f*s).over(.35f);
            kicks(m,i,SWEET+.1f,t0("and each one")+.9f);
        });
        june.place(SWEET-.13f,{0,0,520},0);june.feel(SWEET-.2f,.9f);
        june.at(SWEET-.3f).arms(HIP).face(SLY).spine(0,0,0,.2f).head(-.03f,.1f,.05f).look(HOUSE).over(.1f);
        june.at(copes-.2f).right(WAG).face(ARCH).head(.03f,-.10f,-.08f).over(.35f);
        june.place(LETTER-.11f,{-420,0,520},.28f);
        june.at(LETTER-.3f).left(HOLDUP).right(HIP).face(SLY).spine(0,0,.05f,.2f).head(.05f,.12f,.05f).look({-300,1200,1000}).over(.1f);
        june.at(t0("billionaire",85)-.1f).left({{.62f,.14f,.60f},{.55f,.22f,.80f},{.1f,1,0},{.5f,-.8f,-.1f},OPEN}).face(ARCH).spine(0,0,.16f,.2f).head(-.04f,.25f,.04f).look({900,1500,-200}).over(.32f,.10f);
        june.at(never-.05f).arms(SHRUG).face(SMUG).spine(0,0,0,.1f).head(.02f,.05f,-.12f).look(HOUSE).over(.4f);
        // He isn't hunting for a reason. They are, with magnifying glasses.
        setMen(HUNT-.11f,{{-1200,0,200},{-430,0,420},{430,0,420},{1200,0,200}},{.35f,-.20f,.20f,-.35f});
        each([&](Part& m,int i){
            float s=i&1?-1:1;
            const Arm low{{.16f,-.30f,.66f},{-.45f,-.10f,.88f},{.85f,.05f,.45f},{.7f,-.7f,-.1f},GRIP};
            m.at(HUNT-.3f).right(ASIDE_UP).left(HIP).face(EARNEST).spine(.16f,0,.15f*s,0).head(.10f,.2f*s,0).look({-1500+i*1000.f,700,1500}).over(.1f);
            m.at(reason-.5f).right(low).spine(.34f,0,-.18f*s,0).head(.20f,-.25f*s,0).look({-1500+i*1000.f-500*s,100,1300}).over(.45f);
        });
        men[1].place(YOURE-.11f,{-560,0,420},.20f);men[2].place(YOURE-.11f,{880,0,420},-.20f);
        for(int i:{1,2}){
            men[i].at(YOURE-.3f).right(ASIDE_UP).left(DOWN).face(EARNEST).spine(.10f,0,0,0).head(0,0,0).look(HOUSE).over(.1f);
            men[i].at(YOURE+.45f).left(HEART).face(SHOCK).spine(-.06f,0,0,.1f).head(-.03f,0,.06f).look({160,1330,760}).over(.28f,.10f);
        }
        june.place(YOURE-.11f,{160,0,760},0);
        june.at(YOURE-.3f).left(HIP).right(AHEAD).face(SCOLD).spine(.08f,0,0,.1f).head(.03f,-.12f,0).look({-560,1400,420}).over(.1f);
        june.at(YOURE+.42f).right(HIP).left(AHEAD).head(.03f,.2f,0).look({880,1400,420}).over(.35f,.08f);
        june.at(t0("though")).arms(HIP).face(SMUG).spine(0,0,0,.2f).head(-.02f,0,-.10f).look(HOUSE).over(.35f);
        setMen(FAVOR-.13f,{{LINE[0]+200,0,120},{LINE[1],0,180},{LINE[2],0,180},{LINE[3]-200,0,120}},{.08f,.04f,-.04f,-.08f});
        june.place(FAVOR-.13f,{0,0,560},0);
        for(auto* p:company()){
            p->at(FAVOR-.3f).arms(HEARTS).face(p==&june?ARCH:SORROW).spine(0,0,0,.1f).head(.02f,0,.06f).look(HOUSE).over(.1f);
            p->at(t0("favorite",FAVOR)).arms(p==&june?Arms(WELCOME):out(int(p-&men[0]))).spine(-.03f,0,0,.3f).head(-.06f,0,0).over(.45f);
            p->at(things).arms(p==&june?Arms(VEE):up(int(p-&men[0]))).face(p==&june?DELIGHT:PLEAD).spine(-.06f,0,0,.45f).head(-.12f,0,0).over(.36f,.10f);
        }
        const float noes[5]={92.70f,92.90f,93.10f,93.32f,93.52f};
        for(int k=0;k<5;k++)june.at(noes[k]-.05f).right(k&1?WAG:STOPIT).left(HIP).face(SCOLD).spine(.04f+.015f*k,0,k&1?.06f:-.06f,.1f).head(.03f,k&1?-.14f:.14f,0).over(.15f,.12f);
        each([&](Part& m,int i){m.at(noes[0]).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.10f,0,0,.1f).head(-.03f,0,0).look(HOUSE).over(.2f,.1f);m.feel(NO1,.2f);});
    }

    // ================================================================ the patter
    void questions(){
        const float wise=t0("more wise"),nice=t0("nice"),nice2=t0("love",101),law=t0("law"),property=t0("property"),smart1=SMART1,good1=t0("good",98),good2=t0("good",105),needs=t0("needs your");
        auto dials=[&](float t,int cast){shoot(t,cast,{{0,1210,-200},4400,0,.03f,.05f},{{0,1290,-200},3000,0,.03f,.05f});};
        shoot(MORAL-.12f,M0,{{-60,1230,-100},3900,.05f,.03f,.05f},{{0,1360,-200},3350,.0f,.03f,.05f}); // both dials in full
        dials(smart1-.12f,J);
        shoot(LOVE-.14f,M1|M2,{{0,1130,450},2700,0,.02f,.05f},{{0,1130,450},1900,0,.02f,.05f});
        dials(SMART2-.12f,J);
        shoot(LAW-.12f,M3|M0,{{80,1080,450},2300,-.03f,.02f,.05f},{{0,1080,450},2150,-.03f,.02f,.05f});
        shoot(ONLY-.12f,J,{{80,1080,-100},4600,.0f,.03f,.05f},{{0,1230,-100},3900,.0f,.03f,.05f});
        shoot(LAST-.12f,ALL,{{0,1200,600},2500,0,.02f,0},{{0,1240,600},2080,0,.02f,0});
        // More moral as it grows more wise?
        men[0].place(MORAL-.13f,{140,0,260},-.30f);
        men[0].feel(MORAL,1);
        men[0].at(MORAL-.3f).right(WAG).left(HIP).face(HOPE).spine(0,0,0,.2f).head(-.05f,0,.05f).look(HOUSE).over(.1f);
        men[0].at(wise-.35f).right({{.62f,.42f,.44f},{.62f,.66f,.30f},{.2f,-.3f,-.9f},{.6f,-.6f,-.3f},OPEN}).left(HEART).face(BEAM).spine(-.04f,0,-.08f,.4f).head(-.12f,-.25f,0).look({-900,1700,-400}).over(.45f,.08f);
        // Smart. Is not the same. As good.
        for(int k=0;k<2;k++){
            float a=k?SMART2:SMART1,not_=t0("not the",a),g=k?good2:good1;
            june.place(a-.13f,{0,0,420},0);
            june.at(a-.3f).right({{.86f,.06f,.30f},{.95f,.10f,.10f},{.05f,.9f,.3f},{.2f,-.9f,-.3f},OPEN}).left(HIP).face(k?SCOLD:SLY).spine(0,-.06f,-.10f,.2f).head(0,-.35f,-.05f).look({-900,1300,-300}).over(.1f);
            june.at(not_-.05f).right(k?STOPIT:WAG).face(ARCH).spine(.05f,0,0,.1f).head(.03f,0,k?-.08f:.08f).look(HOUSE).over(.3f,.08f);
            june.at(g-.10f).left({{.86f,.06f,.30f},{.95f,.10f,.10f},{.05f,.9f,.3f},{.2f,-.9f,-.3f},OPEN}).right(HIP).face(k?SCOLD:SMUG).spine(0,.06f,.10f,.2f).head(0,.35f,.05f).look({900,1100,-300}).over(.32f,.09f);
        }
        june.feel(MORAL,.8f);
        // Because it's nice?
        men[1].place(LOVE-.15f,{-640,0,360},.35f);men[2].place(LOVE-.15f,{640,0,360},-.35f);
        for(int i:{1,2}){
            men[i].feel(LOVE-.1f,1);
            men[i].at(LOVE-.3f).arms(CLASP).face(HOPE).spine(0,0,0,.1f).head(0,0,i==1?.14f:-.14f).look(HOUSE).over(.1f);
            men[i].at(nice2).left(i==1?WELCOME:HIP).right(i==1?HIP:WELCOME).face(BEAM).spine(0,0,0,.3f).head(-.04f,0,i==1?-.10f:.10f).over(.35f,.1f);
            men[i].at(nice).arms(HEARTS).face(TENDER).head(.04f,0,i==1?.18f:-.18f).look({0,1300,900}).over(.35f);
        }
        // Law and property?
        men[3].place(LAW-.13f,{-420,0,420},.18f);men[0].place(LAW-.13f,{560,0,420},-.18f);
        for(int i:{3,0}){
            auto& m=men[i];
            m.feel(LAW-.1f,1);
            m.at(LAW-.3f).right(ASIDE_UP).left(HEART).face(HOPE).spine(0,0,0,.3f).head(-.04f,0,0).look(HOUSE).over(.1f);
            m.at(i==3?law-.12f:property-.12f).right(SHOWN).face(BEAM).head(-.06f,0,i==3?.08f:-.08f).over(.28f,.12f);
        }
        june.place(ONLY-.13f,{-1500,0,420},.20f);
        june.at(ONLY-.3f).left(OFFER).right(HIP).face(ARCH).spine(.04f,0,.05f,.1f).head(.02f,.1f,.08f).look(HOUSE).over(.1f);
        june.at(needs-.10f).left({{.60f,.0f,.62f},{.55f,.10f,.82f},{.1f,1,0},{.5f,-.8f,-.1f},POINT}).face(SLY).spine(.05f,0,.12f,.1f).head(.03f,.25f,0).look({-1700,300,-420}).over(.28f,.12f);
        june.go(FALL+.35f,FALL+2.65f,{980,0,420},.35f);
        june.at(FALL+.4f).left(WELCOME).right(DOWN).face(SMUG).spine(0,0,0,.2f).head(-.03f,.10f,.05f).look({600,700,-420}).over(.5f);
        // The list goes on. She doesn't.
        const V crowd[4]={{-850,0,330},{-420,0,220},{450,0,220},{880,0,330}};const float yaw[4]={.55f,.25f,-.25f,-.55f};
        setMen(LAST-.13f,crowd,yaw);
        each([&](Part& m,int i){m.at(LAST-.3f).arms(i==2?Arms(CLASP):i==0?Arms(HEART,WAG):Arms(HEART,OFFER)).face(HOPE).spine(.12f,0,0,.1f).head(-.03f,0,.06f*(i&1?1:-1)).look({0,1330,800}).over(.1f);
            m.at(HIT-.12f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.12f,0,0,.1f).look({0,1330,800}).over(.14f,.1f);});
        june.place(LAST-.13f,{0,0,800},0);
        june.at(LAST-.3f).arms(HIP).face(ARCH).spine(0,0,0,.1f).head(0,0,.05f).look(HOUSE).over(.1f);
        june.at(HIT-.16f).arms({with(STOPIT,SPRAY),with(STOPIT,SPRAY)}).face(SCOLD).spine(.06f,0,0,.2f).head(.02f,0,0).over(.15f,.1f);
    }

    // ================================================================ the interlude
    void alone(){
        const float else_=t0("something else"),will=t0("it will",124),cruelty=t0("cruelty"),toil=t0("toil");
        shoot(HIT+.65f,J,{{0,1230,820},1500,.06f,.02f,.08f},{{0,1200,820},1080,.06f,.02f,.08f});
        shoot(ATOMS-.14f,J|M1,{{-420,1070,100},3400,.0f,.03f,.05f},{{-300,1150,100},2700,.0f,.03f,.05f});
        shoot(FACTORIES-.14f,J,{{0,1330,-300},5400,0,.03f,.05f},{{0,1500,-300},3200,0,.03f,.05f});
        shoot(MALICE-.14f,J,{{40,1290,820},1250,-.08f,.01f,.06f},{{20,1250,820},930,-.08f,.01f,.06f});
        shoot(HEAT-.16f,J,{{0,1500,-300},5000,0,.02f,-.10f},{{0,1650,-300},2900,0,.02f,-.12f});
        june.place(HIT+.60f,{0,0,820},0);june.feel(HIT+.3f,.0f);
        june.at(HIT+.5f).arms(DOWN).face(EARNEST).spine(0,0,0,0).head(.02f,0,0).look(HOUSE).over(.1f);
        june.at(t0("hate you")).face(TENDER).head(.03f,.05f,.08f).over(.9f,0);
        june.at(t0("wish you")).face(SORROW).head(.05f,-.04f,-.06f).over(.8f,0);
        june.place(ATOMS-.15f,{500,0,520},-.40f);
        men[1].place(ATOMS-.15f,{-900,0,320},.15f);men[1].feel(ATOMS-.2f,0);
        men[1].at(ATOMS-.3f).arms(DOWN).face(EARNEST).spine(0,0,0,.1f).head(0,0,0).look(HOUSE).over(.1f);
        men[1].at(ATOMS+.05f).left(OFFER).face(TENDER).head(.16f,.12f,0).look({-700,1100,900}).over(.55f,0);
        men[1].naps.push_back(P{ATOMS+.42f,FACTORIES-.13f});
        june.at(ATOMS-.3f).arms(CLASP).face(TENDER).head(0,-.10f,.05f).look({-900,1400,320}).over(.1f);
        june.at(else_).face(SORROW).head(.06f,-.05f,.04f).over(.8f,0);
        june.at(will).look(HOUSE).face(EARNEST).head(.03f,.05f,0).over(.6f,0);
        june.place(FACTORIES-.15f,{0,0,640},0);
        june.at(FACTORIES-.3f).arms(DOWN).face(EARNEST).spine(0,0,0,0).head(0,0,0).look({0,1500,6500}).over(.1f);
        june.at(BOIL).head(-.03f,-.3f,0).look({-1800,1200,-300}).over(1.2f,0);
        june.place(MALICE-.15f,{0,0,820},.05f);
        june.at(MALICE-.3f).arms(DOWN).face(EARNEST).head(.02f,0,.04f).look(HOUSE).over(.1f);
        june.at(cruelty-.2f).face(TENDER).head(.03f,.04f,-.07f).over(.8f,0);
        june.place(HEAT-.17f,{0,0,640},0);
        june.at(HEAT-.3f).arms(DOWN).face(SORROW).head(.0f,0,0).look(HOUSE).over(.1f);
        june.at(toil).head(.22f,0,.05f).free().over(1.6f,0);
        (void)else_;
    }

    // ================================================================ the finale
    void finish(){
        const float things=t0("things",FINALE),things2=t0("things",AGAIN);
        shoot(FINALE-.12f,ALL,{{0,1380,0},5600,0,.03f,.06f},{{0,1480,0},4200,0,.03f,.06f});
        shoot(t0("favorite",FINALE)-.10f,ALL,{{0,1010,200},3740,0,.02f,.05f},{{0,1230,200},3900,0,.02f,.05f});
        shoot(AGAIN-.14f,ALL,{{0,1720,700},6700,0,.02f,.05f},{{0,1700,700},3500,0,.02f,.05f});
        setMen(FINALE-.13f,{{LINE[0]+150,0,60},{LINE[1],0,120},{LINE[2],0,120},{LINE[3]-150,0,60}},{.08f,.04f,-.04f,-.08f});
        june.place(FINALE-.13f,{0,0,540},0);
        for(auto* p:company()){
            int i=p==&june?-1:int(p-&men[0]);
            float s=i<2?1:-1;
            p->feel(FINALE-.15f,1);
            p->at(FINALE-.3f).left(i<0?ALOFT:s>0?HIP:VEE).right(i<0?ALOFT:s>0?VEE:HIP).face(BEAM).spine(-.04f,0,0,.4f).head(-.08f,0,0).look(HOUSE).over(.1f);
            p->at(t0("favorite",FINALE)).arms(i<0?Arms(WELCOME):out(i)).head(-.05f,0,.05f*s).over(.4f,.08f);
            p->at(things).arms(i<0?Arms(VEE):up(i)).spine(-.07f,0,0,.45f).head(-.12f,0,0).over(.36f,.1f);
            p->at(AGAIN-.05f).left(i<0?HIP:s>0?VEE:HIP).right(i<0?ALOFT:s>0?HIP:VEE).face(BEAM).over(.36f,.1f);
            p->at(t0("favorite",AGAIN)).arms(ALOFT).spine(-.05f,0,0,.4f).head(-.10f,0,0).over(.45f,.08f);
            p->at(things2).arms(i<0?Arms(VEE):up(i)).face(BEAM).spine(-.08f,0,0,.5f).head(-.14f,0,0).over(.32f,.12f);
            p->at(FALLS-.05f).left(i<0?ASIDE_UP:HEART).right(i<0?ASIDE_UP:DOWN).spine(.55f,0,0,-.1f).head(.25f,0,0).free().over(.55f,.03f);
            if(i>=0)kicks(*p,i,FINALE+.05f,t0("favorite",AGAIN)-.2f);
        }
    }

    // ================================================================ the coda
    static constexpr float ASIDE=430;
    void after(){
        const float smarter=t0("smarter"),joke=t0("a joke"),gasp=t0("gasp"),loved=t0("you loved"),if_=t0("if someone"),but=t0("but no"),how=t0("knows how"),far=t0("so far");
        const V hers{ASIDE,1300,1000},his{-ASIDE,1370,1000};
        shoot(CODA-.95f,J|M1,{{0,1330,700},4300,0,.02f,.05f},{{0,1500,700},2400,0,.02f,.05f});
        shoot(CODA+.55f,M1,{{-330,1330,1000},1250,.22f,.0f,.05f},{{-390,1300,1000},1000,.22f,.0f,.05f});
        shoot(LAUGH-.45f,J,{{330,1290,1000},1250,-.22f,.0f,.05f},{{385,1260,1000},1000,-.22f,.0f,.05f});
        shoot(gasp-.45f,J|M1,{{0,1620,700},4000,0,-.02f,.04f},{{0,1700,700},2400,0,-.02f,.04f});
        shoot(SOUL-.25f,J|M1,{{0,1260,1000},1750,0,.0f,.06f},{{0,1260,1000},1540,0,.0f,.06f});
        shoot(COULD-.20f,J,{{340,1300,1000},1080,-.24f,.0f,.05f},{{385,1270,1000},980,-.24f,.0f,.05f});
        shoot(STORY-.40f,J|M1,{{0,1720,700},4700,0,-.01f,-.05f},{{0,1800,700},2650,0,-.01f,-.05f});
        shoot(WERE+.9f,J,{{360,1300,1000},980,-.24f,.0f,.04f},{{445,1270,1000},780,-.24f,.0f,.04f});
        shoot(SO-.30f,J|M1,{{0,1250,1000},1850,0,.0f,.06f},{{-30,1260,1000},1680,0,.0f,.06f});
        shoot(NEVER-.12f,ALL,{{0,1240,700},3700,0,.02f,.04f},{{0,1300,700},3800,0,.02f,.04f});
        june.place(CODA-.96f,{ASIDE,0,1000},-.50f);june.feel(CODA-.9f,0);
        auto& he=men[1];
        he.place(CODA-.96f,{-ASIDE,0,1000},.50f);
        each([&](Part& m,int){m.feel(CODA-.9f,0);});
        june.at(CODA-1.2f).arms(DOWN).face(CALM).spine(0,0,0,0).hips({0,0,0},0,0).head(0,0,.04f).look(his).over(.1f);
        he.at(CODA-1.2f).arms(CLASP).face(EARNEST).spine(.02f,0,0,0).head(.06f,0,0).look({0,1500,760}).over(.1f);
        he.at(t0("meaningful",CODA)-.1f).face(HOPE).head(0,.05f,.08f).look(hers).over(.6f,0);
        he.at(SMARTER).right(OFFER).left(DOWN).face(EARNEST).head(0,0,-.05f).over(.6f,.02f);
        he.at(smarter+.3f).right(DOWN).face(PLEAD).head(.02f,.03f,.10f).over(.8f,0);
        june.at(SMARTER+.5f).face(TENDER).head(.02f,0,.10f).over(.8f,0);
        june.at(LAUGH-.3f).left(OFFER).right(DOWN).face(EARNEST).head(-.02f,0,-.05f).look(his).over(.5f,.02f);
        june.at(joke).face(DELIGHT).head(.02f,.05f,.10f).over(.45f,.02f);
        june.at(gasp-.35f).left(DOWN).face(TENDER).head(-.10f,.12f,0).look({300,2600,2600}).over(.7f,0);
        he.at(STARS-.1f).face(DELIGHT).head(-.16f,-.10f,0).look({-300,2700,2600}).over(.8f,0);
        june.at(SOUL-.1f).left(HEART).face(TENDER).head(.02f,0,.08f).look(his).over(.7f,0);
        he.at(SOUL+.2f).arms(DOWN).face(EARNEST).head(.02f,0,.05f).look(hers).over(.7f,0);
        he.at(loved).face(SORROW).head(.12f,-.05f,.05f).look({-100,900,1500}).over(.9f,0);
        june.at(COULD-.1f).left(DOWN).face(EARNEST).head(0,0,-.04f).look(his).over(.5f,0);
        june.at(if_).face(HOPE).head(-.03f,0,.06f).over(.6f,0);
        june.at(but).face(WORRY).head(.03f,0,0).over(.5f,0);
        june.at(how).face(SORROW).head(.0f,.05f,-.06f).over(.5f,0);
        june.at(far).look(HOUSE).face(EARNEST).head(.02f,.10f,0).over(.6f,0);
        june.at(STORY-.3f).face(SORROW).head(-.06f,.05f,0).look({200,2500,2600}).over(.9f,0);
        he.at(STORY).face(SORROW).head(-.08f,0,0).look({-300,2500,2600}).over(.9f,0);
        june.at(WERE+.7f).face(SORROW).head(.03f,.0f,.05f).look(HOUSE).over(.8f,0);
        june.at(SO-.4f).face(CALM).head(0,0,.05f).look(his).over(.4f,0);
        he.at(SO-.4f).arms(CLASP).face(HOPE).head(.02f,0,.10f).look(hers).over(.4f,0);
        he.at(t0("death",SO)).arms(SHRUG).face(HOPE).head(0,0,-.10f).over(.45f,.05f);
        june.at(t0("death",SO)+.9f).face(ARCH).head(.02f,.12f,0).look(HOUSE).over(.4f,0);
        // Everyone.
        const V burst[4]={{-1500,0,-170},{-560,0,980},{560,0,-170},{1500,0,-170}}; // behind the curtain (z 560), hands and all, which flies open on them
        each([&](Part& m,int i){
            if(i!=1)m.place(NEVER-.13f,burst[i],.10f*(1.5f-i));
            m.at(NEVER-.10f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(.10f,0,0,.3f).head(0,0,0).look(HOUSE).over(.12f,.12f);
        });
        june.at(NEVER-.10f).arms(with(STOPIT,SPRAY)).face(SCOLD).spine(.10f,0,0,.3f).head(0,.35f,0).look(HOUSE).over(.12f,.12f);
        men[2].place(NEVER-.13f,{-30,0,-170},0);
    }

    // ================================================================ light
    void lamps(){
        const V amber{2.2f,1.25f,.66f},steel{.75f,1.05f,1.9f},off{0,0,0};
        const State warm{0,.4f,{1.42f,1.22f,.96f},{.74f,.66f,.56f},{.44f,.25f,.12f},amber,steel,{.115f,.105f,.13f},.52f,.0000026f};
        auto at=[&](State s,float t,float fade){s.t=t;s.fade=fade;states.push_back(s);};
        State s=warm;
        s.key={};s.cloth={};s.right=s.left=off;s.foot={};s.sky={.035f,.03f,.045f};s.spot=0;s.haze=.0000060f;at(s,-1,.1f);
        s.foot={.56f,.25f,.09f};s.spot=1.7f;at(s,.1f,2.4f);
        at(warm,HOPES-.10f,.80f);
        State power=warm;power.cloth={.86f,.74f,.58f};at(power,NEED-.24f,.05f);
        State sea=warm;sea.cloth={.66f,.72f,.70f};at(sea,TRADE-.15f,.05f);
        State cold=warm;cold.key={.10f,.11f,.17f};cold.cloth={.015f,.02f,.03f};cold.foot={.02f,.02f,.03f};cold.right=off;cold.left={.22f,.34f,.70f};cold.sky={.05f,.055f,.08f};cold.spot=0;cold.haze=.0000040f;at(cold,BURN-.11f,.05f);
        State shine=cold;shine.key={.42f,.33f,.24f};shine.right={1.2f,.7f,.36f};shine.foot={.16f,.09f,.04f};shine.spot=.9f;at(shine,SPEND-.11f,.05f);
        shine.key={1.26f,1.03f,.76f};shine.foot={.46f,.28f,.13f};shine.cloth={.16f,.17f,.18f};at(shine,THOSE+.25f,.7f);
        State home=warm;home.cloth={.78f,.64f,.54f};home.key={1.46f,1.22f,.96f};at(home,PETS-.13f,.05f);
        State space=warm;space.key={1.26f,1.16f,1.06f};space.cloth={.50f,.56f,.86f};space.left={.5f,.75f,2.1f};space.sky={.10f,.11f,.17f};at(space,LEAVE-.11f,.05f);
        State blaze=warm;blaze.key={1.52f,1.28f,.98f};blaze.cloth={.92f,.78f,.60f};blaze.foot={.55f,.32f,.15f};at(blaze,SWEET-.13f,.05f);
        at(warm,MORAL-.13f,.05f);
        State dark=cold;dark.key={};dark.left=dark.right=off;dark.sky={.004f,.004f,.006f};dark.foot={};dark.cloth={};dark.spot=0;dark.haze=0;at(dark,HIT,.05f);
        State hush=dark;hush.sky={.022f,.026f,.042f};hush.left={.10f,.16f,.34f};hush.spot=1.5f;hush.haze=.0000050f;at(hush,HIT+.95f,1.2f);
        State embers=hush;embers.cloth={1.7f,.86f,.52f};embers.right={1.1f,.36f,.13f};embers.foot={.05f,.02f,.01f};at(embers,FACTORIES-.14f,1.6f);
        embers.cloth={3.9f,1.5f,.66f};embers.right={2.5f,.70f,.20f};embers.sky={.085f,.040f,.034f};embers.foot={.16f,.06f,.03f};at(embers,HEAT-.6f,3.2f);
        at(dark,136.5f,1.5f);
        at(blaze,FINALE-.13f,.05f);
        State down=dark;down.foot={.30f,.14f,.05f};down.sky={.02f,.018f,.024f};at(down,FALLS+.7f,.9f);
        State ghostly=dark;ghostly.sky={.026f,.027f,.040f};ghostly.left={.14f,.20f,.42f};ghostly.haze=.0000022f;at(ghostly,CODA-.96f,.05f);
        at(blaze,NEVER-.13f,.04f);
        at(dark,NEVER+.95f,.06f);
    }
    State state(float t)const{
        State s=states[0];
        for(auto& n:states){
            if(t<n.t)break;float w=n.fade<.07f?1:smooth(sat((t-n.t)/n.fade)); // under two frames it's a switch: a shot must not open half in the light of the last one
            s.key=mix(s.key,n.key,w);s.cloth=mix(s.cloth,n.cloth,w);s.foot=mix(s.foot,n.foot,w);s.right=mix(s.right,n.right,w);s.left=mix(s.left,n.left,w);
            s.sky=mix(s.sky,n.sky,w);s.spot=mix(s.spot,n.spot,w);s.haze=mix(s.haze,n.haze,w);s.spill=mix(s.spill,n.spill,w);
        }
        return s;
    }
    Light light(float t,const Lens& lens)override{
        Rig r;State s=state(t);
        const Shot& shot_=shots[shot(t)];
        V at=june.mark(t).at,c=lens.target;
        float span=std::clamp((aspect>1?shot_.wide.width:shot_.tall.width*1.5f)*.80f,1700.f,4600.f);
        if(t<HOPES-.17f){ // the wide shot opens on its own lamps
            float on=t>LADIES-.30f?1:0;
            r.follow({-1500,4700,6600},at+Y*860,760,V{1.62f,1.38f,1.10f}*on,.5f,.03f,2300);
        }else if(t>HIT+.3f&&t<FINALE-.2f){
            // One narrow, colourless spot.
            r.follow({-1300,5200,4700},at+Y*900,560,V{1.10f,1.10f,1.16f}*(s.spot/1.5f),.8f,.02f,2200);
            if(t>ATOMS-.2f&&t<FACTORIES-.14f)r.spot({-1500,4600,3600},men[1].mark(t).at+Y*850,7.f,2.4f,mix(V{.80f,.72f,.62f},V{1.75f,1.50f,1.12f},ss(ATOMS+.2f,ATOMS+.9f,t))*(1-ss(ATOMS+2.2f,ATOMS+3.3f,t)),0,.5f,.2f);
        }else if(t>CODA-.96f&&t<NEVER-.13f){
            // The ghost light does the work.
            V g=ghost();
            r.follow({-700,3600,5200},{0,1000,1000},2300,V{.20f,.22f,.30f},.1f,.4f,2600);
            r.spot(g+V{0,0,70},{-ASIDE,1250,1000},70,18,V{2.5f,1.62f,.86f},620,0,.45f,.5f);
            r.spot(g+V{0,0,70},{ASIDE,1250,1000},70,18,V{2.5f,1.62f,.86f},620,0,.45f,.5f);
            r.spot(g,{0,1200,-2000},88,1,V{.95f,.52f,.24f},900,0,.4f,.1f);
            r.spot({0,2500,3600},{0,1250,1000},24,16,V{.26f,.21f,.17f},0,0,.7f,.6f);
        }else{
            r.follow({-1700,4900,6400},{c.x*.6f,1000,c.z*.5f+100},2500,s.key,.10f,s.spill,span).cover(this->lens(shot_.t+.02f),aspect,700,SKY,CLOTH_TOP);
            if(s.spot>.01f)r.spot({at.x-700,4300,5200},at+Y*950,8.f,2.2f,V{1.05f,.90f,.69f}*s.spot,0,.4f,.2f);
        }
        if(t>BURN-.11f&&t<PETS-.13f)for(int i=0;i<4;i++){
            float k=bulb(i,t);
            if(k>.001f)r.spot({bulbX(i,t),2080,330},{bulbX(i,t),800,300},42,34,V{2.4f,1.55f,.80f}*k,1250,.9f,.45f,.6f);
        }
        auto lit=[](V v){return v.x+v.y+v.z>.004f;};
        if(lit(s.foot)&&r.used<9)r.spot({0,-260,2250},{0,1300,200},64,24,s.foot,2600,0,.5f,.35f);
        if(lit(s.cloth)&&r.used<9)r.spot({0,3300,-250},{0,1300,SKY},58,24,s.cloth,2600,0,.6f,.1f);
        if(lit(s.right)&&r.used<9)r.spot({2900,3700,-1000},{200,900,200},24,14,s.right,3600,.5f,.2f);
        if(lit(s.left)&&r.used<9)r.spot({-2900,3700,-1000},{-200,900,200},24,14,s.left,3600,.5f,.2f);
        r.light.skyRGB=s.sky;
        r.light.rimRGB=V{.10f,.08f,.08f}+V{.34f,.26f,.19f}*sat(s.key.x);
        if(t<HOPES)r.light.rimRGB=V{.25f,.16f,.12f};
        r.air(s.haze,t);
        // A blackout is black: with every lamp out, the glow skin has of its own is a red face with hollow eyes.
        if(t>HIT-.2f)r.light.exposure*=smooth(sat((s.key.x+s.spot+s.foot.x+s.left.z*.5f+(s.sky.x+s.sky.y+s.sky.z-.014f)*8)/.25f));
        return r.light;
    }

    // ================================================================ the frame
    float curtain(float t)const{
        if(t>NEVER-.2f)return .85f*smooth(sat((t-NEVER+.16f)/.35f));
        return smooth(sat((t-HOPES+.10f)/1.35f))*(1-smooth(sat((t-FALLS)/1.25f)));
    }
    float duration()const override{return S.duration;}
    int cast()const override{return 8;}
    int shot(float t)override{int i=0;while(i+1<int(shots.size())&&shots[i+1].t<=t+.0101f)i++;return i;} // the scenery changes that much earlier
    void build(Mesh& g,int part,float t)override{
        const Shot& s=shots[shot(t)];
        if(part==0){
            if(!(s.cast&J))return;
            dressed(g,june,t>CODA-.96f?coda:DEBUNKER,t,Moment{},[&](Mesh& m,const Pose& p){
                if(t>RULE-.2f&&t<PRINT-.15f)art.flat(m,art.lens,held(p,1,Z,90),.95f,9);
                else if(t>=PRINT-.15f&&t<TAKE-.46f){
                    const float mm=1.25f;Frame h=held(p,1,Z,350*mm-len(GLASS_ARM));
                    art.flat(m,art.lens,h,mm,9);art.flat(m,art.fineprint,Frame{h.at({0,350*mm,26})}*Frame{{0,-165*.74f,0}},.74f,5);
                }
                if(t>LETTER-.11f&&t<t0("billionaire",85)+.02f)art.flat(m,art.letter,held(p,0,Z,40),1.0f,4);
            });
            return;
        }
        if(part<=4){
            int i=part-1;
            if(!(s.cast&(2<<i)))return;
            bool cat=t>PETS-.13f&&t<LEAVE-.11f,late=t>CODA-.96f&&i==1;
            size_t v=g.v.size(),k=g.tri.size();
            dressed(g,men[i],cat||late?bare[i]:HOPEFUL[i],t,Moment{},[&](Mesh& m,const Pose& p){
                if(cat)Props::catEars(m,p.skull(FELIX),ss(BEST+.2f,BEST+3.0f,t),HOPEFUL[i].cloth*1.5f);
                if(i==2&&t>EXPERTS-.11f&&t<RULE-.1f){
                    V o=Props::grip(p,0).o,tip{POSTER_X-560,mix(1500.f,960.f,smooth(sat((t-t0("profit too")+.1f)/.3f))),-60};V d=unit(tip-o);
                    m.rod(o-d*150,o+d*std::min(1150.f,len(tip-o)),7,Paint(0x8a5a30,WOOD,.35f),10);m.oval(o+d*std::min(1150.f,len(tip-o)),{11,11,11},Paint(0xb23a2e,ENAMEL,.3f),14,10);
                }
                if(t>HUNT-.11f&&t<FAVOR-.13f)art.flat(m,art.lens,held(p,1,Z,90),.95f,9);
                if(t>LAW-.13f&&t<ONLY-.12f)art.flat(m,i==3?art.law:art.house,held(p,1,Z,70),i==3?1.10f:1.05f,i==3?60:24);
            });
            if(i==1&&t>ATOMS-.2f&&t<FACTORIES-.14f&&!watching)dissolve(g,v,k,t);
            return;
        }
        if(part==5){
            bool wide=(aspect>1?s.wide.width:s.tall.width*1.78f)>5200;
            Theatre::boards(g);house.arch(g);house.valance(g,t);
            if(!closeUp(t))Theatre::legs(g);
            Theatre::footlights(g,1.6f*state(t).foot.x);
            if(wide)Theatre::stalls(g,S.beat(t),t>CODA-.96f?0:.3f);
            if(t>TALLY1-14&&t<SWEET-.13f)tally(g,t);
            return;
        }
        if(part==6){if(t>=TALLY1-.01f&&t<TRADE-.15f)return;house.curtain(g,t,[&](float q){return curtain(q);});if(t>CODA-.96f){if(t<NEVER-.12f)ghostLight(g,2.4f+.12f*sinf(t*2.3f));starcloth(g,t);}return;}
        if(t<HOPES-.3f)return;
        if(t<NEED-.24f){backcloth(g,art.sky,4.75f);flown(g,art.title,{0,1985,-300},3.4f,HOPES+.55f,200,t,24);}
        else if(t<TRADE-.15f)powerPlants(g,t);
        else if(t<PETS-.13f)trade(g,t);
        else if(t<LEAVE-.11f)pets(g,t);
        else if(t<SWEET-.13f)earth(g,t);
        else if(t<MORAL-.13f)chorus(g,t,SWEET,MORAL);
        else if(t<HIT+.3f)patter(g,t);
        else if(t<FINALE-.13f)industry(g,t);
        else if(t<CODA-.96f)chorus(g,t,FINALE,CODA);
        else if(t>NEVER-.13f){backcloth(g,art.sky,4.75f);}
    }
    Lens lens(float t)override{
        int i=shot(t);const Shot& s=shots[i];
        float end=i+1<int(shots.size())?shots[i+1].t:S.duration;
        float u=sat((t-s.t)/(end-s.t));
        const View& v=aspect>1?s.wide:s.tall;
        Lens l;
        float width=v.width*(1-v.push*u);
        float far=std::max((aspect>1?1.75f:3.1f)*width,1900.f);
        l.target=v.at;l.eye=v.at+far*V{sinf(v.yaw)*cosf(v.pitch),sinf(v.pitch),cosf(v.yaw)*cosf(v.pitch)};
        l.width=width;l.focus=far;l.aperture=s.iris>0?s.iris:(width<1600?26:width<3000?16:9);
        return l;
    }
};
} // namespace jf::numbers
