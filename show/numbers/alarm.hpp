#pragma once
// No. 16, I Don't Want to Be Alarmist: an evening at home with the Crooner (Felix), 1926. Behind him the house burns down,
// one chorus at a time, and he won't raise his voice. June is the lady of the house, Okafor the butler, and Ada the child
// who keeps pointing at the fire. The pictures on the wall open into the disasters he sings about.
// alarm-art.hpp: every drawing and word. alarm-sets.hpp: the house, the fire, the pictures. This file: the playing, the
// lens and the light. Cues hang on sung words, never on bare seconds.
#include "alarm-sets.hpp"
#include "staged.hpp"

namespace jf::numbers {
const Arm POUR{{.30f,.16f,.62f},{-.30f,.02f,.95f},{.10f,1,.05f},{.80f,-.60f,-.05f},GRIP};            // tipping something out ahead
const Arm COLLAR{{-.12f,.03f,.30f},{-.70f,.62f,-.05f},{.25f,.20f,.95f},{.90f,-.55f,.10f},fingers(.55f,.6f,.66f,.72f,0,V{.2f,-.5f,.8f})}; // a finger in a tight collar
const Arm THUMBOVER{{.34f,.10f,.10f},{.50f,.55f,-.66f},{.40f,-.40f,.80f},{.80f,-.60f,.10f},POINT}; // over there, behind me
const Arm CARRY{{.12f,-.86f,.22f},{.02f,-.97f,.20f},{1,0,0},{.60f,-.30f,-.75f},GRIP};              // something heavy hanging from the hand
const Arm WINDUP{{.24f,-.82f,-.30f},{.06f,-.95f,-.30f},{1,0,0},{.60f,-.10f,-.80f},GRIP};             // a full pail swung back ...
const Arm SWING{{.10f,-.02f,.86f},{.02f,-.30f,.95f},{1,0,0},{.60f,-.76f,-.20f},GRIP};               // ... and forward, letting the water go
const Arm BOTHUP{{.10f,.20f,.56f},{-.10f,.98f,.18f},{.20f,.10f,-.97f},{.80f,-.60f,0},SPRAY};       // look at my hands
const Arm LUGGAGE{{.34f,-.83f,.16f},{.12f,-.97f,.16f},{1,0,0},{.60f,-.30f,-.75f},GRIP};            // a suitcase, held clear of the knee
const Arm PASSOUT{{.72f,-.26f,.40f},{-.10f,.16f,.96f},{.96f,.10f,.10f},{.40f,-.90f,-.10f},GRIP};     // a card held out beside the chest, the face clear above it
const Arm EASY{{.42f,-.30f,.62f},{.55f,.14f,.82f},{.05f,-1,.16f},{.35f,-.95f,-.20f},OPEN};           // WELCOME, short of whoever stands beside him

struct Alarm:AlarmSets,Staged {
    enum {J=1,F=2,O=4,A=8,TRIO=J|O|A,ALL=15};
    Part june{JUNE,S,S.voice("backing"),1.f},felix{FELIX,S,S.voice("spoken"),2.7f},okafor{OKAFOR,S,S.voice("backing"),4.1f},ada{ADA,S,S.voice("backing"),5.3f};
    const V HOUSE{0,1450,7000};
    const V CENTRE{0,0,760},TELLER{-1790,0,500};        // at the microphone; beside an open picture
    const V JSPOT{640,0,250},OSPOT{1090,0,110},ASPOT{1500,0,330};

    Alarm(){
        white=art.blank_();lay();muster();
        const float lead=S.voice("lead"),spoken=S.voice("spoken");
        felix.singing={P{0,spoken},P{MIDGLEY-1,lead},P{FREON-1,spoken}};
        for(auto* p:company())p->place(-1,{0,-6000,0},0);
        for(auto* p:company())p->at(-1).arms(DOWN).face(CALM).look(HOUSE).over(.1f);
        welcome();lead21();chorus(CH1,0);titanic();chorus(CH2,1);chernobyl();wireless();today();bridge();chorus(FINAL,2);freon();imagine();rescue();
        lamps();settle();length=S.duration;
        for(auto* p:company())p->settleCuts(cutting());
    }
    vector<Part*> company(){return {&june,&felix,&okafor,&ada};}
    V face(const Part& p,float t)const{return p.mark(t).at+V{0,p.role==JUNE?1290.f:p.role==FELIX?1360.f:p.role==OKAFOR?1330.f:880.f,60};}
    // Someone standing on something that moves.
    template<class W> void ride(Part& p,float from,float to,W where,float yaw){p.rides.push_back({from,to,where,yaw});p.cuts.push_back(from);}
    void off(Part& p,float t){p.place(t,{0,-6000,0},0);}

    // ================================================================ good evening
    void welcome(){
        shoot(0,F|O|A|J,{{0,1500,0},7000,0,.03f,.10f},{{-300,1650,0},4300,0,.03f,.08f});
        shoot(FOLKS-.12f,F,{{60,1130,760},2300,0,.02f,.05f},{{0,1100,760},1700,0,.02f,.05f});
        shoot(BUT-.12f,F|O,{{270,1140,700},2350,-.06f,.02f,.05f},{{150,1130,700},1750,-.06f,.02f,.04f});
        shoot(CHANCE-.12f,F,{{40,1065,860},1900,0,.02f,.03f},{{40,1080,860},980,0,.02f,.06f});
        shoot(TEENY-.12f,F,{{-20,1220,760},1350,.06f,.02f,.04f},{{0,1200,760},1080,.06f,.02f,.04f});
        shoot(SPARK-.62f,0,{{-1880,560,-1500},1900,.10f,.05f,.05f},{{-1900,620,-1500},1250,.10f,.05f,.05f});
        shoot(HISTORY-.12f,F,{{1230,1500,-1300},3500,.0f,.0f,.04f},{{620,1500,-1200},1900,.0f,.0f,.04f});
        shoot(MAESTRO-.14f,F,{{2050,1050,-900},2800,.10f,.02f,.05f},{{1960,1080,-900},2250,.10f,.02f,.05f});
        const float in=MAESTRO+1.85f;
        shoot(in,F|J|O|A,{{0,1500,0},7000,0,.03f,.03f},{{0,1650,0},4300,0,.03f,.03f});
        shoot(in+1.35f,0,{{700,1500,-1400},2900,0,.0f,.80f,{-450,527,0}},{{250,1500,-1400},2000,0,.0f,.80f,{0,527,0}});

        felix.place(-.9f,CENTRE,0);june.place(-.9f,{1150,0,-420},-.30f);okafor.place(-.9f,{2050,0,-300},-.40f);ada.place(-.9f,{-1050,0,-900},.45f);
        for(auto* p:company())p->feel(0,.25f);
        felix.at(-.5f).arms(DOWN).face(CALM).look(HOUSE).over(.1f);
        felix.at(.5f).left(COLLAR).right(COLLAR).head(-.06f,.10f,.05f).face(SMUG).over(.6f);
        felix.at(1.7f).arms(DOWN).head(0).face(DELIGHT).over(.6f);
        june.at(-.5f).left(HIP).right(POISED).face(DELIGHT).look(face(felix,1)).over(.1f);
        okafor.at(-.5f).left(CHESTED).right(DOWN).face(CALM).look(face(felix,1)).over(.1f);
        ada.at(-.5f).arms(DOWN).face(ARCH).look(HEARTH+V{0,350,200}).over(.1f);
        // The room settles; he takes the microphone into his confidence.
        felix.at(FOLKS-.3f).left(HEART).right(DOWN).face(TENDER).look(HOUSE).over(.1f);
        felix.at(FOLKS+.05f).left(WELCOME).right(HEART).face(DELIGHT).head(.02f,.06f,-.04f).over(.5f);
        felix.at(t0("alarmist")-.45f).arms(STOPIT).face(EARNEST).spine(-.02f,0,0,.1f).head(.03f,0,.06f).over(.4f);
        // The butler brings the evening paper.
        okafor.place(BUT-.13f,{1650,0,760},-.95f);okafor.go(BUT-.12f,BUT+1.25f,{520,0,800},-.95f);
        okafor.at(BUT-.3f).left(OFFER).right(DOWN).face(CALM).look(face(felix,5)).over(.1f);
        felix.at(BUT-.3f).left(DOWN).right(DOWN).face(DELIGHT).spine(0).over(.1f);
        felix.at(BUT+.65f).left(OFFER).look({420,1050,900}).head(.08f,.35f,0).over(.45f);
        felix.at(t0("people")+.5f).arms(CUE).look({0,1020,1160}).head(.16f,0,0).face(ARCH).over(.5f);
        felix.at(CHANCE-.4f).arms(CUE).look({0,1020,1160}).face(ARCH).head(.12f,0,0).over(.1f);
        felix.at(CHANCE+.15f).arms(with(CUE,GRIP)).face(WORRY).look(HOUSE).head(.02f,0,.05f).over(.4f);
        felix.at(t0("kills us all")-.1f).face(SHOCK).over(.3f);
        // "Just a teeny one."
        felix.at(TEENY-.3f).left(DOWN).right(TINY).face(SMUG).head(0,.05f,.07f).look(HOUSE).over(.1f);
        felix.at(t0("teeny",TEENY)-.10f).right(TINY).face(SLY).spine(.05f).head(.06f,-.05f,.12f).look({-120,1290,1300}).over(.35f);
        felix.place(HISTORY-.13f,{560,0,-560},.10f);
        felix.at(HISTORY-.3f).left(DOWN).right(DOWN).face(DELIGHT).spine(0).head(0).look(HOUSE).over(.1f);
        felix.at(HISTORY+.1f).left(PRESENT).right(HEART).face(DELIGHT).head(-.02f,.12f,0).over(.5f);
        felix.at(t0("full of")).left(ALOFT).look({1500,2000,-1600}).head(-.10f,.5f,0).over(.5f);
        felix.at(t0("ones")-.05f).left(TINY).face(SLY).look(HOUSE).head(.04f,.10f,.08f).over(.4f);
        felix.place(MAESTRO-.15f,{1450,0,-250},.55f);
        felix.at(MAESTRO-.3f).left(ALOFT).right(HIP).face(BEAM).look(PIANOLA+Y*900).head(-.04f,.3f,0).over(.1f);
        felix.at(MAESTRO+.25f).left(AHEAD).over(.28f,.12f);
        felix.at(MAESTRO+1.1f).left(WELCOME).right(HEART).face(DELIGHT).look(HOUSE).over(.5f);
        for(auto* p:company())p->feel(MAESTRO+.3f,.9f);
        felix.place(in-.01f,CENTRE,0);june.place(in-.01f,JSPOT,-.18f);okafor.place(in-.01f,OSPOT,-.22f);ada.place(in-.01f,ASPOT,-.26f);
        felix.at(in-.2f).left(EASY).right(WELCOME).face(BEAM).look(HOUSE).head(-.03f).over(.1f);
        for(auto* p:{&june,&okafor,&ada})p->at(in-.2f).arms(DOWN).face(DELIGHT).look(HOUSE).head(0).over(.1f);
        june.at(in+.1f).left(HIP).right(ALOFT).over(.4f);okafor.at(in+.2f).left(CHESTED).face(SMUG).over(.4f);ada.at(in+.1f).look({-2350,300,-1500}).face(ARCH).head(0,-.5f,0).over(.4f);
        for(auto* p:company())off(*p,in+1.36f);
    }

    // ================================================================ 1921: leaded gasoline
    void lead21(){
        shoot(MIDGLEY-.12f,F|O,{{0,1400,0},5750,0,.02f,.05f},{{-760,1420,0},3100,0,.02f,.05f});
        shoot(LEAD-.12f,O,{{-560,1130,-700},2550,.06f,.03f,.05f},{{-620,1060,-700},1500,.06f,.03f,.05f});
        shoot(HUM-.12f,O|F,{{-600,1210,-600},3850,.0f,.03f,.05f},{{-600,1400,-600},3450,.0f,.03f,.05f});
        shoot(KNEW-.12f,A,{{880,1230,-420},2750,-.06f,.02f,.05f},{{880,1130,-420},1600,-.06f,.02f,.05f});
        shoot(WASH-.12f,O|J,{{330,1080,-450},3100,.0f,.03f,.05f},{{400,1080,-450},2700,.0f,.03f,.05f});
        shoot(SAFE-.12f,O,{{-420,1290,-800},1750,.05f,.02f,.05f},{{-420,1260,-800},1180,.05f,.02f,.05f});
        shoot(POISONED-.12f,O|J|A,{{110,1130,-620},3560,.0f,.02f,.05f},{{150,1230,-620},2650,.0f,.02f,.05f});
        const float shrug=S.end("second time",AGAIN)+.12f;
        shoot(shrug,F,{{-1760,1180,500},1750,.10f,.02f,.05f},{{-1790,1170,500},1250,.10f,.02f,.05f});

        felix.place(MIDGLEY-.13f,TELLER,.34f);felix.feel(MIDGLEY,.8f);
        felix.at(MIDGLEY-.3f).left(PRESENT).right(DOWN).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(NOTION).left(OFFER).right(HIP).face(ARCH).look({-900,1300,-500}).head(-.02f,.3f,0).over(.5f);
        felix.at(t0("twentyone")).left(WELCOME).right(HEART).look(HOUSE).face(DELIGHT).head(0).over(.5f);
        felix.at(HUM).left(PRESENT).right(DOWN).face(BEAM).look({-600,1200,-800}).head(0,.3f,0).over(.4f);
        // Mr. Midgley of General Motors, his can of lead and somebody's motor car.
        okafor.place(MIDGLEY-.13f,{-1000,SILL,-660},.55f);okafor.feel(MIDGLEY,.5f);
        okafor.at(MIDGLEY-.3f).left(CHESTED).right(DOWN).face(EARNEST).look(HOUSE).head(0).over(.1f);
        okafor.at(NOTION-.1f).left(DOWN).right(with(ALOFT,POINT)).face(SHOCK).head(-.10f,0,0).over(.35f,.1f);
        okafor.at(t0("nineteen",NOTION)).right(CARD).face(SMUG).look({-300,900,-900}).head(.03f,.2f,0).over(.5f);
        okafor.at(LEAD-.3f).left(OFFER).right(CARD).face(SLY).look(hood()).head(.06f,.15f,0).over(.1f);
        okafor.at(t0("lead",LEAD)-.10f).right(POUR).face(DELIGHT).spine(.10f,0,.12f).over(.45f);
        okafor.at(HUM-.3f).arms(WELCOME).face(BEAM).look(HOUSE).spine(0).head(0).over(.1f);
        okafor.at(HUM+.5f).left(PRESENT).right(HEART).face(BEAM).head(-.05f,.15f,0).over(.5f);
        // The child with the right answer.
        ada.place(KNEW-.13f,{560,SILL,-330},.16f);ada.feel(KNEW,.3f);
        ada.at(KNEW-.3f).left(BESIDE).right(DOWN).face(EARNEST).look(HOUSE).head(0).over(.1f);
        ada.at(t0("poison",KNEW)-.10f).left(with(BESIDE,POINT)).right(WAG).face(WORRY).head(.03f,.10f,0).over(.35f);
        ada.at(UNPROVEN+.40f).arms(DOWN).face(SHOCK).look({960,1650,-380}).head(-.18f,.5f,0).over(.3f);
        ada.at(SEE).arms(HIP).face(SCOLD).look(HOUSE).head(.04f,0,.08f).over(.35f);
        // His hands, for the press.
        V b=basinAt();okafor.place(WASH-.13f,{b.x,SILL,b.z-330},0);
        okafor.at(WASH-.3f).arms(DOWN).face(DELIGHT).look(HOUSE).head(0).spine(.05f).over(.1f);
        for(int i=0;i<2;i++){int s=i?-1:1;okafor.holds.push_back({i,WASH+.05f,SAFE-.10f,[=](float t){float u=t*tau*1.15f;V o=b+V{s*(46+16*sinf(u)),34+18*cosf(u),18*s*sinf(u)};return fist(o,V{s*.2f,.75f,.55f},V{-s*.9f,-.15f,.35f},i);},FLAT,.45f});}
        okafor.at(WASH+.1f).face(BEAM).look(camera()+Y*1000).head(.05f,.20f,.05f).spine(.12f).over(.4f);
        okafor.at(PRESS).look(HOUSE).head(.02f,.05f,-.05f).over(.4f);
        okafor.at(SAFE-.05f).arms(BOTHUP).face(BEAM).spine(0,0,0,.2f).look(HOUSE).head(-.04f,0,.05f).over(.35f,.12f);
        okafor.at(t0("can be")).arms(VEE).face(BEAM).over(.35f,.1f);
        june.place(WASH-.13f,{1290,SILL,-440},-.95f);june.feel(WASH,.5f);
        june.at(WASH-.3f).left(DOWN).right(CARD).face(DELIGHT).look(b+Y*250).head(0).spine(.08f).over(.1f);
        june.at(PRESS+.1f).left(HOLDUP).face(BEAM).spine(.12f).over(.3f);
        // In bed, for the second time.
        okafor.place(POISONED-.13f,BED+V{0,0,-40},0);okafor.feel(POISONED-.2f,.0f);
        okafor.at(POISONED-.3f).arms(with(HUG,RELAX)).face(SORROW).look(HOUSE).head(.05f,0,.16f).spine(0).over(.1f);
        okafor.at(AGAIN-.1f).face(WORRY).look({760,1250,-430}).head(.05f,.35f,.10f).over(.5f);
        okafor.at(t0("time",AGAIN)).face(SORROW).look(HOUSE).head(.12f,0,.18f).over(.5f);
        june.place(POISONED-.13f,{aspect<1?2400.f:1560.f,SILL,-560},-.35f);june.at(POISONED-.3f).left(CUP).right(HIP).face(ARCH).look(HOUSE).spine(.04f,.05f).head(.02f,-.1f,.1f).over(.1f);
        ada.place(POISONED-.13f,{aspect<1?-2200.f:-1330.f,SILL,-420},.30f);ada.at(POISONED-.3f).left(DOWN).right(CUP).face(ARCH).look(HOUSE).spine(.04f).head(.02f,.1f,-.1f).over(.1f);
        june.at(AGAIN-.05f).left(with(ALOFT,POINT)).face(SHOCK).over(.35f);ada.at(AGAIN-.05f).arms(SHRUG).face(ARCH).over(.35f);
        june.feel(POISONED,.8f);ada.feel(POISONED,.8f);
        felix.at(shrug-.3f).arms(DOWN).face(CALM).look(HOUSE).head(0).over(.1f);
        felix.at(shrug+.10f).arms(SHRUG).face(SMUG).head(.02f,.10f,.08f).over(.4f);
    }

    // ================================================================ "I don't want to be alarmist"
    void chorus(float c,int n){
        const string want=n<2?"want":"wanna",alarmed=n<2?"alarmist":"alarmin'";
        const float no1=t0("no",c),scene=t0("scene",c),wouldnt=t0("wouldn't",c),no2=t0("no",scene),teeny_=t0("teeny",c),just=t0("just a teeny",c),say=t0("say ten",c);
        const float again=n<2?t0("i don't want",c+2):t0("i don't wanna",c+2),no3=t0("no",again),wouldnt2=t0("wouldn't",again),absurd=t0("absurd",c),so=whisper(c),hs=house(c),fire_=burning(c),calm=calmest(c);
        for(auto* p:company())p->feel(c-.3f,n==2?.75f:.9f);
        // ---- a: the room, and what is happening behind him
        if(n==0)shoot(c-.12f,ALL,{{-180,1300,300},4700,.05f,.03f,.05f},{{-50,1560,300},3500,.06f,.03f,.05f});
        if(n==1)shoot(c-.12f,ALL,{{-60,1420,200},5700,0,.03f,.05f},{{0,1640,300},3900,.04f,.03f,.05f});
        if(n==2)shoot(c-.12f,ALL,{{0,1560,0},7000,0,.03f,.06f},{{0,1700,0},4300,0,.03f,.06f});
        felix.place(c-.13f,CENTRE,0);june.place(c-.13f,JSPOT,-.18f);okafor.place(c-.13f,OSPOT,-.22f);ada.place(c-.13f,ASPOT,-.26f);
        felix.at(c-.3f).left(DOWN).right(HEART).face(TENDER).look(HOUSE).head(0).spine(0).hips({0,0,0}).over(.1f);
        felix.at(t0(want,c)).left(EASY).right(HEART).face(DELIGHT).head(-.02f,.08f,-.05f).over(.5f);
        felix.at(t0(alarmed,c)-.1f).arms(STOPIT).face(ARCH).head(.03f,0,.06f).over(.4f);
        for(auto* p:{&june,&okafor,&ada})p->at(c-.3f).arms(DOWN).face(n==2?WORRY:DELIGHT).look({0,1300,900}).head(0).spine(0).hips({0,0,0}).over(.1f);
        // Ada has seen it. Nobody else has.
        ada.at(c+.6f).left(DOWN).right(with(AHEAD,POINT)).face(n?WORRY:ARCH).look({-2350,500,-1500}).head(0,-.5f,0).over(.4f);
        nono(no1,n);
        if(n<2)shoot(no1-.13f,TRIO,{{1080,1090,230},1950,-.10f,.02f,.03f},{{1080,1090,230},1500,-.10f,.02f,.03f});
        else shoot(no1-.13f,TRIO,{{900,1350,-300},3100,-.04f,.0f,.04f},{{900,1500,-300},2000,-.04f,.0f,.04f});
        // ---- c: "wouldn't want to make a scene"
        if(n==0)shoot(wouldnt-.12f,F|J|O|A,{{440,1170,560},2700,-.05f,.02f,.05f},{{190,1190,560},2150,-.05f,.02f,.05f});
        if(n==1)shoot(wouldnt-.12f,F|J|O|A,{{-380,1190,600},2700,.16f,.02f,.05f},{{190,1230,700},2350,.16f,.02f,.05f});
        if(n==1){okafor.place(wouldnt-.13f,OSPOT+V{aspect>1?900.f:0.f,0,0},-.22f);ada.place(wouldnt-.13f,ASPOT+V{900,0,0},-.26f);} // out of this closer picture altogether, not a sleeve at its side
        if(n==2)shoot(wouldnt-.12f,F|J|O|A,{{280,1190,560},2900,.05f,.02f,.05f},{{430,1200,560},2250,.05f,.02f,.05f});
        felix.at(wouldnt-.05f).left(n==1?COLLAR:EASY).right(n==1?DOWN:HIP).face(n==1?SMUG:SLY).look(HOUSE).head(-.02f,.10f,.05f).over(.45f);
        felix.at(scene-.12f).arms(WAG).face(ARCH).head(.03f,0,-.06f).over(.4f);
        nono(no2,n);
        // ---- e: "just a teeny chance the AI kills us, dears"
        {float s=n==1?-1:1;shoot(just-.12f,F,{{s*-30.f,1230,760},n==2?1500.f:1300.f,s*.10f,.02f,.05f},{{0,1215,760},1040,s*.10f,.02f,.05f});
        felix.at(just-.3f).left(DOWN).right(DOWN).face(CALM).look(HOUSE).head(0).over(.1f);
        if(s>0)felix.at(teeny_-.25f).right(TINY);else felix.at(teeny_-.25f).left(TINY);
        felix.at(teeny_-.24f).face(SLY).head(.04f,-.06f*s,.10f*s).over(.4f);
        felix.at(t0("kills",c)-.08f).face(DELIGHT).head(.06f,.05f*s,-.06f*s).over(.3f);
        felix.at(t0("dears",c)-.08f).face(TENDER).arms(with(HEART,FLAT)).head(.02f,0,.10f*s).over(.4f);}
        // ---- f: the number he says aloud
        if(n==1){
            shoot(say-.12f,F,{{470,1220,600},2900,0,.02f,.05f},{{370,1330,600},2480,0,.02f,.05f});
            felix.place(say-.13f,{-430,0,760},.16f);
            felix.at(say-.3f).left(DOWN).right(HIP).face(DELIGHT).look(HOUSE).over(.1f);
            felix.at(ten(c)-.1f).left(PRESENT).face(BEAM).look({900,1200,620}).head(0,.35f,0).over(.35f);
            felix.at(twenty(c)-.05f).left(SHRUG).right(SHRUG).face(ARCH).look(HOUSE).head(0,0,.08f).over(.35f);
            felix.at(between(c)-.1f).left(TINY).right(HIP).face(SMUG).head(.03f,.05f,-.06f).over(.4f);
        }else{
            shoot(say-.12f,F|(n==0?O:0),{{-790,1500,-500},3300,-.10f,.0f,.05f},{{-800,1600,-500},3050,-.06f,.0f,.05f});
            felix.place(say-.13f,{60,0,700},-.42f);
            felix.at(say-.3f).left(DOWN).right(DOWN).face(DELIGHT).look(HOUSE).head(0).over(.1f);
            felix.at(ten(c)-.1f).right(PRESENT).face(ARCH).head(0,-.10f,.05f).over(.35f);
            felix.at(twenty(c)-.1f).right(ALOFT).head(-.02f,-.05f,-.05f).over(.35f);
            felix.at(between(c)-.1f).right(SHRUG).left(SHRUG).face(SMUG).head(0,.05f,.08f).over(.4f);
            if(n==0){ // the butler sets it, with a feather duster's worth of tact
                okafor.place(say-.13f,{-820,0,-960},-2.5f);okafor.at(say-.3f).left(DOWN).right(DOWN).face(CALM).look(DIAL).over(.1f);
                okafor.at(ten(c)-.25f).left(ALOFT).look(DIAL).head(-.25f,0,0).over(.3f);okafor.at(between(c)+.3f).arms(WAITING).face(SMUG).over(.5f);
            }
        }
        // ---- g: again
        if(n==0)shoot(again-.12f,ALL,{{-250,1320,300},4900,.08f,.03f,.05f},{{-50,1560,300},3500,.08f,.03f,.05f});
        if(n==1)shoot(again-.12f,ALL,{{250,1420,200},5600,-.05f,.03f,.05f},{{200,1600,200},3300,-.05f,.03f,.05f});
        if(n==2)shoot(again-.12f,ALL,{{150,1500,0},6300,-.03f,.03f,.05f},{{250,1700,0},4000,-.03f,.03f,.05f});
        felix.place(again-.13f,CENTRE,0);june.place(again-.13f,JSPOT,-.18f);okafor.place(again-.13f,OSPOT,-.22f);ada.place(again-.13f,ASPOT,-.26f);
        felix.at(again-.3f).arms(DOWN).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(t0(want,again)).left(HEART).right(WELCOME).face(TENDER).head(-.02f,-.08f,.05f).over(.5f);
        felix.at(t0(alarmed,again)-.1f).arms(STOPIT).face(EARNEST).head(.03f,0,-.06f).over(.4f);
        nono(no3,n);
        if(n==2){ // And that is where the household slips out.
            for(auto* p:{&june,&okafor,&ada})p->at(no3+.75f).arms(with(HUSHED,POINT)).face(WORRY).spine(.10f).head(.05f).over(.25f);
            june.go(no3+.9f,no3+3.2f,{3300,0,420},1.35f);okafor.go(no3+1.0f,no3+3.3f,{3750,0,300},1.35f);ada.go(no3+1.6f,no3+3.6f,{3600,0,520},1.35f);
        }
        // ---- h: "wouldn't want to sound absurd"
        const float s=n==1?-1:1;
        shoot(wouldnt2-.12f,F|(n<2?A:0),{{s*190,1130,740},2300,s*-.12f,.02f,.05f},{{s*170,1130,740},1720,s*-.12f,.02f,.05f});
        felix.at(wouldnt2-.3f).left(HIP).right(DOWN).face(ARCH).look(HOUSE).head(0).over(.1f);
        felix.at(t0("sound",wouldnt2)-.1f).right(CUP).face(ARCH).head(0,-.10f,.08f).over(.4f);
        felix.at(absurd-.1f).arms(SHRUG).face(SMUG).head(.02f,.05f,-.06f).over(.4f);
        if(n<2){ // Ada tries again.
            V from{s*1500.f,0,520},to{s*660.f,0,700};ada.place(wouldnt2-.13f,from,-s*1.2f);ada.go(wouldnt2+.1f,wouldnt2+1.7f,to,-s*1.05f);
            ada.at(wouldnt2-.3f).arms(DOWN).face(WORRY).look(face(felix,wouldnt2)).over(.1f);
            ada.at(absurd-.1f).arms(with(AHEAD,GRIP)).face(PLEAD).look(face(felix,absurd)).head(-.12f,0,0).over(.4f);
            ada.at(absurd+.65f).left(s>0?with(THUMBOVER,POINT):DOWN).right(s>0?DOWN:with(THUMBOVER,POINT)).face(SHOCK).over(.70f);
        }
        // ---- i: the whisper
        if(n==0){
            shoot(so-.12f,F|A,{{130,1060,740},1900,-.04f,.02f,.05f},{{120,1060,740},1300,-.04f,.02f,.05f});
            ada.place(so-.13f,{430,0,700},-1.05f);
            // His hand is on its way to his lips before the cut: held out any longer it would lie across her face.
            felix.at(so-.42f).left(HUSHED).right(DOWN).face(TENDER).look(face(ada,so)).head(.14f,.42f,.05f).spine(.10f).over(.6f);
            ada.at(so-.3f).arms(DOWN).face(PLEAD).look(face(felix,so)).over(.1f);ada.at(t0("whisper",c)).right(HUSHED).face(WORRY).over(.4f);
            shoot(hs-.12f,F|A,{{-1020,1330,-300},4200,.0f,.02f,.06f},{{-1430,1400,-500},2500,.0f,.02f,.06f});
            felix.at(hs-.3f).left(DOWN).right(CUP).face(TENDER).look({-200,1200,1050}).head(.05f,-.12f,.08f).spine(.06f).over(.1f);
            ada.at(hs-.3f).left(DOWN).right(with(ALOFT,POINT)).face(SHOCK).look({-2350,1000,-1450}).head(0,-.4f,0).over(.1f);
            ada.at(fire_-.1f).arms(VEE).face(SHOCK).over(.3f,.12f);
        }else if(n==1){ // It goes down the line in a whisper, and the last of them does something about it.
            const float word=t0("whisper",c);
            const V line[4]={{-610,0,720},{-130,0,690},{390,0,680},{860,0,760}};Part* who[4]={&felix,&june,&okafor,&ada};
            shoot(so-.12f,ALL,{{120,1130,700},2650,0,.02f,.05f},{{120,1190,700},2300,0,.02f,.05f});
            for(int i=0;i<4;i++){who[i]->place(so-.13f,line[i],i==3?-.7f:.42f);who[i]->at(so-.3f).arms(DOWN).face(CALM).look(HOUSE).head(0).spine(0).over(.1f);}
            const float tell[3]={so+.05f,hs-.15f,fire_-.35f};
            for(int i=0;i<3;i++){
                who[i]->at(tell[i]).right(WHISPER).face(ARCH).look(face(*who[i+1],so)).head(.02f+.10f*(i==2),.55f,.06f).spine(i==2?.22f:.05f,.12f).over(.3f);
                who[i+1]->at(tell[i]+.1f).look(face(*who[i],so)).head(-.02f,-.35f,-.10f).face(ARCH).over(.3f);
                who[i]->at(tell[i]+.95f).right(DOWN).face(SMUG).look(HOUSE).head(0).spine(0).over(.35f);
            }
            (void)word;
            shoot(fire_+.22f,A,{{870,870,760},1500,-.06f,.02f,.05f},{{870,880,760},1050,-.06f,.02f,.05f});
            ada.at(fire_+.25f).left(DOWN).right(CARRY).face(EARNEST).look(HOUSE).head(.12f,0,0).over(.22f);ada.at(fire_+.55f).head(-.08f,0,0).over(.2f);ada.at(fire_+.80f).head(.12f,0,0).over(.2f);ada.at(fire_+1.05f).right(HOLDUP).head(-.03f,0,.05f).face(BEAM).over(.3f);
        }else{
            shoot(so-.12f,F,{{0,1430,300},5600,0,.02f,.40f},{{0,1550,300},3300,0,.02f,.38f});
            felix.at(so-.05f).left(DOWN).right(HUSHED).face(TENDER).look(HOUSE).head(.05f,0,.06f).spine(.05f).over(.45f);
            felix.at(hs-.1f).left(HEART).right(CUP).face(TENDER).look({-200,1230,1100}).head(.06f,-.10f,.08f).over(.5f);
            felix.at(fire_+.9f).arms(DOWN).face(TENDER).look(HOUSE).head(0).spine(0).over(.7f);
        }
        // ---- j: "in the calmest little words"
        const float push=n==2?.16f:.07f;
        shoot(calm-.12f,F,{{n==1?30.f:-30.f,1250,760},1200,n==1?-.08f:.08f,.01f,push},{{0,1235,760},960,n==1?-.08f:.08f,.01f,push});
        felix.place(calm-.13f,CENTRE,0);
        felix.at(calm-.3f).left(DOWN).right(DOWN).face(TENDER).look(HOUSE).head(.02f,0,.05f).spine(0).over(.1f);
        felix.at(t0("calmest",c)).left(HEART).face(TENDER).head(.05f,.05f,-.05f).over(.7f);
        felix.at(t0("little",calm)-.1f).right(TINY).face(SMUG).head(.03f,-.05f,.08f).over(.5f);
        if(n==2)felix.at(t0("words",calm)-.1f).right(HUSHED).face(TENDER).head(.06f,0,.05f).over(.6f);
        // Whatever is burning lights the back of his collar.
        if(n<2){for(auto* p:{&june,&okafor,&ada})off(*p,calm-.13f);}
    }
    // "(no, no)": two fingers, two shakes of the head, dead in time.
    void nono(float at,int n){
        const float two=t0("no",at+.1f);
        for(auto* p:{&june,&okafor}){int s=p==&june?1:-1;
            // each wags the hand on the free side, so neither waves in front of the other
            if(p==&june)p->at(at-.32f).left(HIP).right(WAG);else p->at(at-.32f).left(WAG).right(DOWN);
            p->at(at-.32f).face(n==2?WORRY:ARCH).look(HOUSE).over(.28f);
            p->at(at-.05f).head(.02f,.22f*s,.05f).over(.24f);p->at(two-.10f).head(.02f,-.22f*s,-.05f).over(.24f);if(p==&june)p->at(two+.42f).right(DOWN);else p->at(two+.42f).left(DOWN);
            p->at(two+.42f).face(n==2?WORRY:DELIGHT).head(0).over(.4f);}
        // Ada shakes her head at them.
        ada.at(at-.25f).arms(n?VEE:HIP).face(n?SHOCK:ARCH).look(face(okafor,at)).head(-.1f,-.4f,0).over(.3f);
        ada.at(two+.4f).left(DOWN).right(with(AHEAD,POINT)).look({-2350,600,-1500}).face(WORRY).head(0,-.5f,0).over(.4f);
    }

    // ================================================================ 1912: the Titanic
    void titanic(){
        shoot(TITANIC-.12f,ALL,{{0,1400,0},5750,0,.02f,.05f},{{-430,1430,0},3650,0,.02f,.05f});
        const float low=t0("and they're"),for_=t0("for a dinghy");
        shoot(low-.12f,A,{{-1060,1330,-620},3050,.05f,.02f,.05f},{{-1330,1060,-620},1650,.05f,.02f,.05f});
        shoot(TRADE-.12f,J|O,{{850,1680,-700},2850,-.04f,.0f,.05f},{{790,1650,-700},2050,-.04f,.0f,.05f});
        shoot(for_-.12f,A,{{-1300,1190,-620},2450,.08f,.02f,.05f},{{-1390,1190,-620},1500,.10f,.02f,.05f});
        shoot(SAFER-.12f,O|J,{{1000,1740,-760},2150,.05f,.0f,.05f},{{885,1740,-760},1720,.05f,.0f,.05f});
        shoot(FRIEND-.12f,J|A|O,{{-560,1400,-600},3000,.0f,.02f,.05f},{{-560,1430,-600},3000,.0f,.02f,.05f});
        shoot(PASS-.12f,J,{{-160,1760,-600},1700,-.05f,.0f,.05f},{{-120,1740,-600},1150,-.05f,.0f,.05f});
        shoot(WAIT-.12f,ALL,{{0,1400,0},5750,0,.02f,.05f},{{-430,1430,0},3650,0,.02f,.05f});

        for(float at:{TITANIC,WAIT})felix.place(at-.13f,TELLER+V{-60,0,0},.34f);felix.feel(TITANIC,.7f);
        felix.at(TITANIC-.3f).left(PRESENT).right(HEART).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(t0("water",TITANIC)-.1f).left(SHRUG).right(SHRUG).face(ARCH).over(.4f);
        felix.at(WAIT-.3f).left(DOWN).right(TINY).face(SMUG).look(HOUSE).head(.02f,0,.06f).over(.1f);
        // Ada, in the boat, with a lantern.
        auto inBoat=[&](float t){return V{BOATX+40,boatY(t)+160,-645};};
        ride(ada,TITANIC-.13f,CH2-.13f,inBoat,.18f);
        ada.feel(TITANIC,.0f);
        ada.at(TITANIC-.3f).left(DOWN).right(HOLDUP).face(WORRY).look(HOUSE).head(0).spine(0).over(.1f);
        ada.at(low).left(with(ALOFT,OPEN)).face(PLEAD).look({200,1800,-600}).head(-.10f,.5f,0).over(.4f);
        ada.at(for_-.2f).left(PRESENT).face(PLEAD).look(HOUSE).head(-.05f,.10f,.05f).over(.35f);
        ada.at(t0("float",for_)).left(HEART).face(WORRY).look({200,1800,-600}).head(-.10f,.4f,0).over(.4f);
        ada.at(FRIEND+.2f).left(ALOFT).face(PLEAD).look({-100,1850,-600}).head(-.14f,.45f,0).over(.4f);
        ada.at(WAIT-.2f).left(HEART).face(SORROW).look({900,1700,-600}).head(-.05f,.45f,0).over(.3f);
        // The party on the deck.
        auto stand=[&](Part& p,float t,float x,float z,float yaw){p.place(t,deck(t+.02f).at({x,0,z}),yaw);};
        for(float at:{TITANIC,TRADE,SAFER,FRIEND,PASS,WAIT})stand(okafor,at-.13f,at==FRIEND||at==PASS?600.f:at==TRADE||at==SAFER?390.f:260.f,60,at==TRADE?-.25f:-.10f);
        for(float at:{TITANIC,TRADE,SAFER,FRIEND,PASS,WAIT})stand(june,at-.13f,at==FRIEND||at==PASS?-1080.f:at==TRADE||at==SAFER?-480.f:-420.f,at==FRIEND||at==PASS?150.f:60.f,at==FRIEND||at==PASS?-.55f:.25f);
        june.feel(TITANIC,.35f);okafor.feel(TITANIC,.35f);
        okafor.at(TITANIC-.3f).left(HOLDUP).right(CHESTED).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        june.at(TITANIC-.3f).left(DOWN).right(HOLDUP).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        okafor.at(TRADE-.3f).left(HOLDUP).right(HIP).face(DELIGHT).look(face(june,TRADE)).over(.1f);
        june.at(TRADE-.3f).left(OFFER).right(HOLDUP).face(DELIGHT).look(face(okafor,TRADE)).head(0,.2f,0).over(.1f);
        june.at(t0("lovely")).left(WELCOME).look({700,2200,-700}).face(BEAM).head(-.10f,.2f,0).over(.5f);
        okafor.at(t0("lighted")+.7f).look({200,1450,-1000}).face(ARCH).head(.05f,-.35f,0).over(.35f);
        june.at(SAFER-.3f).left(HEART).right(HOLDUP).face(DELIGHT).look(face(okafor,SAFER)).head(0,.3f,0).over(.1f);
        okafor.at(SAFER-.3f).left(HOLDUP).right(CHESTED).face(SMUG).look(HOUSE).head(-.05f,0,0).spine(-.03f,0,0,.2f).over(.1f);
        okafor.at(t0("here",SAFER)-.1f).right(with(numbers::PRESS,POINT)).face(BEAM).spine(-.02f,0,0,.2f).head(-.08f,-.05f,.05f).over(.35f,.1f);
        okafor.at(t0("millionaire")).right(HIP).face(SMUG).head(-.10f,.05f,0).over(.4f);
        june.at(FRIEND-.3f).left(DOWN).right(CUP).face(BEAM).look(inBoat(FRIEND)+Y*900).head(.05f,-.35f,0).spine(.06f).over(.1f);
        june.at(t0("glee")-.1f).left(CARD).right(HIP).face(BEAM).over(.4f,.1f);
        okafor.at(FRIEND-.3f).left(HOLDUP).right(CHESTED).face(DELIGHT).look({-300,1900,-500}).head(0,-.3f,0).over(.1f);
        june.at(PASS-.3f).left(PASSOUT).right(HIP).face(SLY).look(HOUSE).head(0,0,.05f).spine(0).over(.1f);
        june.at(t0("back on",PASS)).right(AHEAD).face(ARCH).look(inBoat(PASS)+Y*900).head(.05f,-.4f,.05f).over(.4f);
        june.at(t0("morning",PASS)-.1f).right(HEART).face(BEAM).look(HOUSE).head(-.05f,.05f,-.06f).over(.4f);
        june.at(WAIT-.3f).left(HOLDUP).right(HEART).face(BEAM).look({900,1900,-600}).head(0,.2f,0).over(.1f);
        okafor.at(WAIT-.3f).left(HOLDUP).right(CHESTED).face(BEAM).look({300,1900,-600}).head(0,-.2f,0).over(.1f);
    }

    // ================================================================ 1986: Chernobyl
    void chernobyl(){
        const float town=t0("the town held"),brushed=t0("brushed aside");
        shoot(CHERNOBYL-.12f,F|J|O,{{0,1400,0},5750,0,.02f,.05f},{{-560,1430,0},3300,0,.02f,.05f});
        shoot(town-.12f,J|O,{{40,1150,-650},2750,.05f,.02f,.06f},{{-40,1170,-650},1750,.05f,.02f,.06f});
        shoot(READ-.12f,A,{{-420,810,-420},1700,.08f,.02f,.05f},{{-420,980,-420},1180,.08f,.02f,.05f});
        shoot(HIGHLY-.12f,A|O,{{120,1170,-500},2750,.0f,.02f,.05f},{{80,1200,-500},2150,.0f,.02f,.05f});
        const V TRUTH{-420,SILL,-430},DESK{640,SILL,-880};
        felix.place(CHERNOBYL-.13f,TELLER,.34f);felix.feel(CHERNOBYL,.35f);
        felix.at(CHERNOBYL-.3f).left(PRESENT).right(DOWN).face(EARNEST).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(town-.4f).left(DOWN).right(HEART).face(TENDER).look({0,1200,-600}).head(0,.35f,0).over(.6f);
        // A slow dance, under what is falling.
        const V mid{-60,SILL,-700};
        auto turn=[&](float t){return .95f-.34f*(t-CHERNOBYL);}; // they come round side on to us, so neither ever hides the other
        for(auto* p:{&june,&okafor}){float s=p==&june?1:-1;p->cuts.push_back(CHERNOBYL-.13f);
            p->rides.push_back({CHERNOBYL-.13f,READ-.13f,[=](float t){float a=turn(t);return mid+V{s*235*cosf(a),0,-s*235*sinf(a)};},0,[=](float t){return turn(t)-s*pi*.5f;}});
            p->feel(CHERNOBYL,.5f);}
        okafor.at(CHERNOBYL-.3f).left(OFFER).right(HUG).face(TENDER).look(V{0,-1,0}).free().head(.05f,.05f,0).spine(0).over(.1f);
        june.at(CHERNOBYL-.3f).left(HUG).right(OFFER).face(TENDER).free().head(-.04f,-.05f,.08f).spine(0).over(.1f);
        for(auto [p,s]:{std::pair{&june,1},std::pair{&okafor,-1}})(void)p,(void)s;
        clasp(CHERNOBYL-.12f,READ-.14f,mid,turn);
        off(june,READ-.14f);
        // Who read the radiation right?
        ada.place(READ-.13f,TRUTH,.10f);ada.feel(READ,.0f);
        ada.at(READ-.3f).arms(CUE).face(WORRY).look(TRUTH+V{0,760,400}).head(.14f,0,0).spine(.03f).over(.1f);
        ada.at(t0("right",READ)-.2f).arms(CUE).face(SHOCK).look(HOUSE).head(-.02f,0,.05f).over(.4f);
        ada.at(HIGHLY-.3f).arms(CUE).face(PLEAD).look(DESK+Y*1350).head(-.10f,.5f,0).over(.1f);
        ada.at(t0("emotional",HIGHLY)).face(SHOCK).look(TRUTH+V{200,1800,200}).head(-.15f,.1f,0).over(.3f);
        ada.at(brushed-.05f).face(SORROW).look(TRUTH+V{0,600,500}).head(.15f,0,0).over(.4f);
        ada.go(brushed+.05f,GODFATHER+.2f,TRUTH+V{-700,0,60},-.5f);
        okafor.place(READ-.13f,DESK,-.28f);okafor.feel(READ,.0f);
        okafor.at(READ-.3f).left(DOWN).right(ALOFT).face(SCOLD).look(face(ada,READ)).head(.05f,-.3f,0).spine(0).over(.1f);
        okafor.at(HIGHLY-.05f).right(jf::numbers::PRESS).spine(.14f).over(.22f,.12f);
        okafor.at(t0("emotional",HIGHLY)+.25f).right(HIP).face(SCOLD).spine(0).over(.3f);
        okafor.at(brushed-.08f).right(STOPIT).left(HIP).face(SMUG).head(-.05f,-.15f,0).over(.35f);
    }
    // The couple's outer hands, joined.
    template<class T> void clasp(float from,float to,V mid,T turn){
        auto hold=[=](float t){float a=turn(t);return mid+V{sinf(a)*330,1010+14*sinf(t*2.4f),cosf(a)*330};};
        okafor.holds.push_back({0,from,to,[=](float t){float a=turn(t);return fist(hold(t),Y,V{cosf(a),.1f,-sinf(a)},0);},fingers(.35f,.4f,.45f,.5f,.05f,V{.3f,-.4f,.8f}),.02f});
        june.holds.push_back({1,from,to,[=](float t){float a=turn(t);return fist(hold(t)+Y*12,Y,V{-cosf(a),.1f,sinf(a)},1);},fingers(.30f,.35f,.4f,.45f,.05f,V{.3f,-.4f,.8f}),.02f});
    }

    // ================================================================ the wireless
    // Three of them bring the needle down on a rope, over their shoulders.
    static constexpr V TUGJ{-1010,0,-520},TUGO{-690,0,-60},TUGA{-330,0,430};
    V grab(int who,int hand,float t)const{const V o=who==0?TUGJ:who==1?TUGO:TUGA;const float y=who==0?1015:who==1?1020:640,k=who==2?.72f:1;float heave=12*sinf(pi*S.beat(t));return o+V{(hand?-95.f:15.f)*k,y-(hand?0.f:95.f)*k,(235.f+(hand?0.f:85.f))*k+heave};}
    void rope(Mesh& g,float t)const{
        if(t<ROUNDS-.13f||t>TODAY-.13f)return;
        vector<V> way={needleTip(t)};
        for(int i=0;i<3;i++){const V o=i==0?TUGJ:i==1?TUGO:TUGA;const float y=i==0?1180:i==1?1195:745,k=i==2?.72f:1;way.push_back(o+V{-150*k,y,-60*k});way.push_back(o+V{-135*k,y-20,90*k});way.push_back(grab(i,1,t));way.push_back(grab(i,0,t));}
        way.push_back(TUGA+V{60,60,560});
        const int n=int(way.size())-1;
        g.tube(220,8,[&](float u){float x=u*n;int i=std::clamp(int(x),0,n-1);float f=x-i;V a=way[std::max(0,i-1)],b=way[i],c=way[i+1],d=way[std::min(n,i+2)];if(i==0)a=b;return four(.5f*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f),13);},Paint(0xcdb58a,CLOTH,.9f));
    }
    void wireless(){
        shoot(GODFATHER-.12f,0,{{-1130,1880,-1450},2650,.06f,.0f,.05f},{{-900,1880,-1450},2250,.06f,.0f,.05f});
        shoot(HONEST-.12f,0,{{-1330,2230,-1500},2050,-.04f,.0f,.05f},{{-1330,2230,-1500},1600,-.04f,.0f,.05f});
        shoot(ROUNDS-.12f,TRIO,{{-1030,1285,-500},4300,.06f,.0f,.03f},{{-1000,1480,-500},2250,.06f,.0f,.05f});
        const V at[3]={TUGJ,TUGO,TUGA};Part* who[3]={&june,&okafor,&ada};
        for(int i=0;i<3;i++){Part& p=*who[i];p.place(ROUNDS-.13f,at[i],.24f);p.feel(ROUNDS-.2f,.45f);
            p.at(ROUNDS-.3f).arms(DOWN).face(i==2?SCOLD:EARNEST).look(HOUSE).spine(.24f,0,0).head(-.12f,.05f,0).hips({0,-40,0}).over(.1f);
            p.at(t0("less",ROUNDS)).face(i==2?WORRY:BEAM).over(.35f);
            for(int h=0;h<2;h++)p.holds.push_back({h,ROUNDS-.14f,TODAY-.14f,[this,i,h](float t){V a=grab(i,h,t);return fist(a,unit(grab(i,1,t)-grab(i,0,t)),V{h?1.f:-1.f,.05f,.25f},h);},GRIP,.02f});}
    }

    // ================================================================ today
    void today(){
        const float broke=t0("broke out"),firm=t0("a firm"),off_=t0("two whole");
        shoot(TODAY-.12f,F,{{0,1400,0},5750,0,.02f,.05f},{{-640,1430,0},3300,0,.02f,.05f});
        shoot(broke-.12f,0,{{-560,830,-620},2300,.08f,.05f,.05f},{{-640,860,-620},1500,.08f,.05f,.05f});
        shoot(firm-.12f,0,{{960,1180,-900},2650,-.05f,.02f,.05f},{{1180,1180,-900},1500,-.05f,.02f,.05f});
        shoot(PAUSED-.12f,J|O,{{-180,1200,-600},3250,.0f,.02f,.05f},{{-240,1290,-600},2950,.0f,.02f,.05f});
        shoot(SWEET-.12f,F,{{-1770,1250,500},1600,.08f,.02f,.05f},{{-1790,1200,500},1080,.08f,.02f,.05f});
        felix.place(TODAY-.13f,TELLER,.34f);felix.feel(TODAY,.5f);
        felix.at(TODAY-.3f).left(PRESENT).right(DOWN).face(EARNEST).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(SWEET-.3f).arms(DOWN).face(DELIGHT).look({-700,1200,-400}).head(0,.35f,0).over(.1f);
        felix.at(t0("isn't",SWEET)-.1f).arms(with(HEART,FLAT)).face(TENDER).look(HOUSE).head(.03f,.05f,.12f).over(.45f);
        felix.at(t0("sweet",SWEET)+.5f).face(CALM).head(0).over(1.0f);
        june.place(PAUSED-.13f,{90,SILL,-520},-.15f);okafor.place(PAUSED-.13f,{880,SILL,-560},-.15f);
        for(auto* p:{&june,&okafor}){p->feel(PAUSED,.4f);p->at(PAUSED-.3f).left(DOWN).right(DOWN).face(DELIGHT).look(CASE+Y*1300).head(0,-.35f,0).spine(0).over(.1f);p->at(PAUSED-.29f).left(LUGGAGE).over(.1f);}
        june.at(PAUSED+.35f).right(PRESENT).face(BEAM).over(.4f);okafor.at(PAUSED+.75f).right(with(ALOFT,OPEN)).face(BEAM).look(HOUSE).head(0,.05f,0).over(.4f);
        june.at(off_-.1f).right(HUSHED).face(SLY).look(HOUSE).head(.03f,0,.06f).over(.35f);okafor.at(off_).right(HUSHED).face(SLY).look(HOUSE).over(.35f);
        june.go(off_+.55f,off_+2.8f,{1700,SILL,-420},1.25f);okafor.go(off_+.45f,off_+2.6f,{2300,SILL,-480},1.25f);
    }

    // ================================================================ the bridge: the man whose dream it is
    void bridge(){
        const V STOOL{-560,0,220},DREAMER{-1500,0,330};
        shoot(BRIDGE-.12f,O,{{270,1230,0},3500,.0f,.0f,.06f},{{100,1400,0},2700,.0f,.0f,.06f});
        shoot(SALARY-.12f,O,{{285,1210,250},2720,.05f,.0f,.02f},{{100,1400,250},2300,.05f,.0f,.02f}); // the warning and him, until his salary hangs in front of it
        shoot(HARDER-.12f,O,{{-880,1230,330},1700,-.12f,.0f,.05f},{{-1420,1220,330},1250,-.12f,.0f,.05f});
        shoot(DREAM-.35f,O,{{0,1260,-700},4700,.0f,.0f,.05f},{{-1110,1300,-700},2500,.0f,.0f,.05f});
        shoot(CURE-.12f,O,{{-700,1260,-900},3300,.0f,.0f,.05f,{1500,0,0}},{{-1450,1260,-900},1800,.0f,.0f,.0f,{2750,0,0}});
        shoot(LEARN-.12f,0,{{0,560,-560},3700,.0f,.02f,.05f},{{0,600,-560},2300,.0f,.02f,.05f});
        shoot(WITHAI-.12f,0,{{-880,760,-560},2900,.0f,.02f,.05f},{{-880,800,-560},2000,.0f,.02f,.05f});
        shoot(NOSECOND-.10f,0,{{220,700,-560},4900,.0f,.02f,.03f},{{150,760,-560},3200,.0f,.02f,.03f});
        okafor.place(BRIDGE-.13f,STOOL,.62f);okafor.feel(BRIDGE,.0f);
        okafor.at(BRIDGE-.3f).arms(DOWN).face(WORRY).look(WARNING()+Y*420).head(-.05f,.25f,0).spine(0).over(.1f);
        okafor.at(t0("understand")).right(CHESTED).face(SHOCK).head(-.08f,.25f,.05f).over(.7f);
        okafor.at(SALARY-.3f).right(DOWN).face(WORRY).look(WARNING()+Y*420).head(-.05f,.25f,0).over(.1f);
        okafor.at(t0("depends")).face(CALM).look(ENVELOPE()+Y*400).head(-.02f,.15f,0).over(.6f);
        okafor.at(t0("not",SALARY)).left(OFFER).face(DELIGHT).head(-.02f,.12f,.06f).over(.7f);
        okafor.place(HARDER-.13f,DREAMER,.45f);
        okafor.at(HARDER-.3f).arms(DOWN).face(CALM).look({-400,1400,700}).head(0,.15f,0).over(.1f);
        okafor.at(t0("builds")).right(HEART).face(HOPE).look({0,1600,-800}).head(-.08f,.5f,0).over(.8f);
        okafor.place(DREAM-.36f,{-1950,0,60},.95f);
        okafor.at(DREAM-.6f).left(DOWN).right(HEART).face(HOPE).look({0,1500,-1100}).head(-.06f,.25f,0).over(.1f);
        okafor.at(CURE).left(OFFER).face(TENDER).look({-900,1400,-1100}).over(.8f);
        okafor.place(CURE-.13f,{-1880,0,-60},1.0f);
        okafor.at(STARS).left(ALOFT).face(BEAM).look({0,1700,-1200}).head(-.12f,.2f,0).over(.9f);
    }

    // ================================================================ one more thing
    void freon(){
        const float invented=t0("invented");
        shoot(FREON-.12f,F|O,{{560,1390,330},3900,.0f,.02f,.05f},{{560,1300,330},2500,.0f,.02f,.05f});
        shoot(OZONE-.12f,F,{{150,1330,-500},5400,.0f,.02f,.05f},{{760,1680,-500},3600,.0f,.02f,.05f});
        shoot(HOLE-.12f,0,{{500,1420,-700},2500,.0f,.02f,.05f},{{490,1420,-700},1700,.0f,.02f,.05f});
        shoot(BANNED-.12f,F,{{-120,1420,-500},5000,.0f,.02f,.05f},{{-400,1650,-500},3800,.0f,.02f,.05f});
        felix.place(FREON-.13f,{-260,0,760},.10f);felix.feel(FREON-.3f,.1f);
        felix.at(FREON-.3f).arms(DOWN).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(FREON+.05f).left(WAG).right(HIP).face(ARCH).head(0,.10f,.05f).over(.35f);
        felix.at(invented-.1f).left(PRESENT).face(DELIGHT).look(FRIDGE+Y*1300).head(0,.4f,0).over(.45f);
        felix.at(t0("too",FREON)).left(SHRUG).right(SHRUG).face(SMUG).look(HOUSE).head(0,0,.08f).over(.4f);
        okafor.place(FREON-.13f,{1165,225,-30},-.22f);okafor.feel(FREON,.1f);
        okafor.at(FREON-.3f).arms(with(HUG,FLAT)).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        okafor.at(invented+.55f).left(with(ALOFT,OPEN)).right(HUG).face(BEAM).head(-.03f,0,.06f).over(.4f,.1f);
        felix.place(OZONE-.13f,{1980,0,420},-.42f);
        felix.at(OZONE-.3f).left(DOWN).right(PRESENT).face(EARNEST).look({500,1500,-600}).head(-.02f,-.35f,0).over(.1f);
        felix.place(BANNED-.13f,{aspect>1?1700.f:4200.f,0,420},-.38f); // not in the phone shape: there is only room for the sky
        felix.at(BANNED-.3f).right(PRESENT).left(DOWN).face(DELIGHT).look({-1200,1600,-100}).head(-.02f,-.4f,0).over(.1f);
        felix.at(FIX).right(ALOFT).face(BEAM).look({500,1500,-600}).head(-.06f,-.30f,0).over(.4f);
    }
    // "Imagine that!" And at last he looks round.
    float SHOUTED=0;
    void imagine(){
        shoot(IMAGINE-.12f,F,{{0,1230,760},1750,.0f,.02f,.04f},{{0,1210,760},1300,.0f,.02f,.04f});
        const float turn=t0("that",IMAGINE);SHOUTED=bar(.5f);
        felix.place(IMAGINE-.13f,CENTRE,0);felix.feel(IMAGINE-.3f,0);
        felix.at(IMAGINE-.3f).left(DOWN).right(HEART).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        felix.at(IMAGINE-.02f).left(THUMBOVER).face(SMUG).head(0,.20f,.05f).over(.32f);
        felix.at(turn-.08f).look({900,1300,-1500}).head(0,1.05f,0).spine(0,0,.55f).face(SMUG).over(.34f);
        // The band crashes back in. So does everything else.
        shoot(SHOUT-.02f,F,{{0,1290,760},1080,.0f,.0f,-.10f},{{0,1280,760},900,.0f,.0f,-.10f});
        felix.at(SHOUT-.04f).arms(with(PAW,SPRAY)).face(SHOCK).look(HOUSE).head(-.06f,0,0).spine(-.05f,0,0,.2f).over(.24f,.12f);
        shoot(SHOUTED-.10f,F,{{260,1450,500},4400,.0f,.02f,.03f},{{200,1560,500},3400,.0f,.02f,.03f});
        felix.place(SHOUTED-.11f,{-1180,0,820},.80f);
        felix.at(SHOUTED-.3f).left(CUP).right(CUP).face(SHOCK).look({2000,1500,1400}).head(-.10f,.25f,0).spine(-.02f,0,0,.3f).over(.1f);
        felix.at(SHOUTED+.05f).spine(.12f,0,0,.2f).head(-.05f,.25f,0).face(SHOCK).over(.2f,.12f);
    }

    // ================================================================ and everybody comes running
    static constexpr V MICFIRE{-255,1190,985};
    const float THROW[4]={bar(4)+.36f,bar(3)+.36f,bar(3)+.54f,bar(4)+.54f};      // when the water leaves the pail: June, Felix, Okafor, Ada
    void rescue(){
        for(auto* p:company())p->feel(bar(1),.9f);
        shoot(bar(1)-.08f,F,{{0,1450,-200},7000,.0f,.03f,.05f},{{0,1700,-200},4300,.0f,.03f,.05f});
        shoot(bar(2)-.08f,ALL,{{120,1050,450},3000,.05f,.02f,.05f},{{60,1100,450},2000,.05f,.02f,.05f});
        shoot(bar(3)-.08f,F|O,{{-1750,1380,-900},3800,.0f,.02f,.04f},{{-1680,1450,-900},2300,.0f,.02f,.04f});
        shoot(bar(4)-.08f,J|A,{{1750,1380,-900},4000,.0f,.02f,.04f},{{2000,1500,-900},2500,.0f,.02f,.04f});
        shoot(bar(5)-.08f,ALL,{{0,1500,0},7000,.0f,.03f,.05f},{{0,1700,0},4300,.0f,.03f,.05f});
        shoot(bar(6)-.08f,F|A,{{0,1130,800},1900,.0f,.02f,.05f},{{-130,1140,800},1700,.0f,.02f,.05f});
        shoot(bar(7)-.08f,0,{{-1380,2300,-1500},2600,.0f,.0f,.05f},{{-1380,2200,-1500},1650,.0f,.0f,.05f});
        shoot(bar(8)-.08f,ALL,{{0,1420,200},6200,.0f,.03f,.05f},{{0,1600,200},4000,.0f,.03f,.05f});
        fires.push_back({MICFIRE,70,190,2,OZONE,.5f,bar(6.55f)});     // the last little flame, right under his nose
        // He waves them in.
        felix.place(bar(1)-.09f,CENTRE,0);felix.at(bar(1)-.3f).arms(ALOFT).face(SHOCK).look(HOUSE).head(0).spine(0).over(.1f);
        for(int i=0;i<4;i++)felix.at(bar(1)+.42f*i).left(i&1?ALOFT:WELCOME).right(i&1?ALOFT:WELCOME).face(EARNEST).over(.32f);
        // The household, with pails.
        const V in[4]={{760,0,420},{-300,0,300},{1280,0,250},{150,0,780}};Part* who[4]={&june,&felix,&okafor,&ada};
        for(int i=0;i<4;i++){Part& p=*who[i];p.place(bar(2)-.09f,in[i]+V{1150,0,0},-1.25f);p.go(bar(2)-.08f,bar(3)-.1f,in[i]-V{700,0,0},-1.25f);
            p.at(bar(2)-.3f).arms(CARRY).face(i==3?BEAM:EARNEST).look(in[i]+V{-3000,1000,0}).head(0).spine(.10f).hips({0,0,0}).over(.1f);}
        // One pail each: swung back, thrown at `go`, and the empty one hangs from the hand while the other arm cheers.
        auto throws=[&](Part& p,float at,float go,V where,float yaw,V aim){p.place(at,where,yaw);const bool l=pailHand(p)==0;auto two=[&](Arm pail_,Arm other){return l?std::pair{pail_,other}:std::pair{other,pail_};};const float turn=l?.22f:-.22f;
            auto a=two(WINDUP,DOWN),b=two(SWING,DOWN),c=two(CARRY,VEE);p.at(at-.2f).left(a.first).right(a.second).face(EARNEST).look(aim).head(0).spine(-.04f,0,turn).over(.1f);
            p.at(go-.24f).left(b.first).right(b.second).spine(.16f,0,-.6f*turn).over(.28f,.06f);p.at(go+.42f).left(c.first).right(c.second).face(BEAM).spine(0).over(.45f);};
        throws(felix,bar(3)-.09f,THROW[FELIX],V{-900,0,-560},-2.35f,V{-2360,1000,-1500});throws(okafor,bar(3)-.09f,THROW[OKAFOR],V{-1700,0,-300},-2.75f,V{-3270,900,-1500});
        throws(june,bar(4)-.09f,THROW[JUNE],V{1150,0,-420},2.45f,V{2700,1300,-1100});throws(ada,bar(4)-.09f,THROW[ADA],V{1700,0,-250},2.6f,V{3130,900,-1390});
        const V end[4]={{640,0,420},{0,0,640},{1240,0,300},{-560,0,560}};
        // Four in a line: only the two at the ends spread an arm, everybody else's go straight up, so no hand is in a neighbour's face.
        auto line=[&](int i,Arm in_,Arm out_){return Arms(i==2?out_:in_,i==3?out_:in_);};
        for(float at:{bar(5),bar(8)})for(int i=0;i<4;i++){Part& p=*who[i];p.place(at-.09f,end[i],-end[i].x*.0002f);p.at(at-.3f).arms(at<bar(6)?Arms(DOWN):line(i,HIGH,VEE)).face(BEAM).look(HOUSE).head(0).spine(0).hips({0,0,0}).over(.1f);}
        for(int i=0;i<4;i++){who[i]->at(bar(5)+.4f).arms(line(i,EASY,WELCOME)).face(DELIGHT).look({0,2000,-1500}).head(-.1f,0,0).over(.4f);who[i]->at(bar(5)+1.1f).arms(line(i,HIGH,VEE)).face(BEAM).look(HOUSE).head(-.05f).over(.4f);}
        // One left. It's Ada's.
        felix.place(bar(6)-.09f,{130,0,700},-.35f);ada.place(bar(6)-.09f,{-620,0,900},1.05f);
        felix.at(bar(6)-.3f).arms(with(PAW,SPRAY)).face(SHOCK).look(MICFIRE).head(.10f,-.25f,0).over(.1f);
        ada.at(bar(6)-.3f).arms(CARRY).face(SLY).look(MICFIRE).head(-.12f,.1f,0).over(.1f);
        ada.at(bar(6.22f)).left(DOWN).right(with(ALOFT,GRIP)).face(EARNEST).over(.42f);
        ada.at(bar(6.75f)).arms(HIP).face(SMUG).look(face(felix,bar(6.5f))).head(-.12f,.2f,.08f).over(.35f);
        felix.at(bar(6.62f)).arms(with(HEART,FLAT)).face(TENDER).look(face(ada,bar(6.5f))).head(.22f,-.35f,.05f).over(.45f);
        // Hands up, all of them.
        for(int i=0;i<4;i++){who[i]->at(bar(8)+.35f).arms(line(i,EASY,WELCOME)).face(BEAM).over(.3f);who[i]->at(bar(8.42f)).arms(line(i,HIGH,VEE)).face(BEAM).head(-.08f,0,0).over(.28f,.12f);}
    }
    // Buckets that are thrown: from, to, when they leave.
    struct Throw {V a,b;float at,size;const Part* who=nullptr;};   // who: the water leaves that performer's pail, wherever it is by then
    vector<Throw> thrown()const{return {
        {{},{-2360,1000,-1420},THROW[FELIX],1,&felix},{{},{-3200,900,-1420},THROW[OKAFOR],1,&okafor},{{-900,1050,-700},{-1700,1400,-1400},bar(3)+1.0f,1},
        {{},{2650,1500,-960},THROW[JUNE],1,&june},{{},{3130,900,-1300},THROW[ADA],.8f,&ada},{{700,1100,-600},{700,2100,-1580},bar(4)+.95f,1.1f},{{1500,1100,-600},{2300,2100,-1580},bar(4)+1.1f,1.1f},
        {{-900,1100,-400},{-700,1100,-1560},bar(5)+.1f,1.3f},{{900,1100,-400},{700,1100,-1560},bar(5)+.25f,1.3f},{{-300,1300,-400},{-900,2900,-1480},bar(5)+.6f,1.4f},{{500,1300,-400},{1500,2900,-1480},bar(5)+.75f,1.4f},
        {{-430,1290,930},MICFIRE+Y*40,bar(6.42f),.16f}};}

    // ================================================================ the light
    void lamps(){
        const V no{};
        State evening{0,.3f,{1.18f,1.00f,.80f},{.62f,.55f,.42f},{1.0f,.66f,.38f},{.34f,.50f,.62f},{.125f,.118f,.122f},.0000014f,.30f};
        cue(evening,-1,.1f);
        State picture=evening;picture.key={1.14f,1.00f,.84f};picture.cloth={.72f,.62f,.46f};picture.right={.9f,.62f,.40f};
        cue(picture,MIDGLEY-.13f,.02f);
        State sick=picture;sick.key={.86f,.92f,.78f};sick.cloth={.38f,.46f,.34f};cue(sick,POISONED-.13f,.02f);cue(picture,S.end("second time",AGAIN)+.1f,.02f);
        State hotter=evening;hotter.key={1.10f,.90f,.68f};hotter.cloth={.50f,.40f,.28f};hotter.sky={.115f,.100f,.098f};cue(hotter,CH1-.13f,.02f);
        State sea_=picture;sea_.key={1.02f,.94f,.84f};sea_.cloth={.34f,.40f,.48f};sea_.sky={.10f,.112f,.140f};sea_.left={.30f,.52f,.85f};cue(sea_,TITANIC-.13f,.02f);
        State hot=hotter;hot.key={1.04f,.82f,.60f};hot.cloth={.36f,.26f,.18f};hot.sky={.100f,.082f,.080f};hot.haze=.0000026f;cue(hot,CH2-.13f,.02f);
        State ashen=picture;ashen.key={.84f,.80f,.78f};ashen.cloth={.40f,.36f,.40f};ashen.sky={.10f,.10f,.115f};ashen.left={.40f,.50f,.66f};ashen.haze=.0000030f;cue(ashen,CHERNOBYL-.13f,.02f);
        cue(hot,GODFATHER-.13f,.02f);
        State lab_=picture;lab_.key={.90f,.90f,.86f};lab_.cloth={.40f,.50f,.50f};lab_.sky={.105f,.118f,.124f};cue(lab_,TODAY-.13f,.02f);
        State spot_=evening;spot_.key={1.02f,.95f,.86f};spot_.cloth=no;spot_.right=no;spot_.left={.14f,.22f,.42f};spot_.sky={.034f,.037f,.052f};spot_.haze=.0000050f;spot_.spill=.02f;cue(spot_,BRIDGE-.13f,.02f);
        State blaze_=hot;blaze_.key={.98f,.72f,.48f};blaze_.cloth={.22f,.13f,.08f};blaze_.sky={.092f,.066f,.060f};blaze_.haze=.0000040f;cue(blaze_,FINAL-.13f,.02f);
        State above=sea_;above.key={1.05f,.98f,.88f};above.cloth=no;above.right=no;cue(above,OZONE-.13f,.02f);
        cue(blaze_,IMAGINE-.13f,.02f);
        State dawn=evening;dawn.key={1.16f,1.04f,.90f};dawn.cloth={.46f,.44f,.42f};dawn.sky={.135f,.135f,.145f};cue(dawn,bar(5.2f),1.6f);
        State end=dawn;end.key=no;end.cloth=no;end.right=no;end.left=no;end.sky={.003f,.003f,.004f};end.haze=0;cue(end,length>0?length:S.duration-1.15f,.7f);
    }
    Light light(float t,const Lens& lens)override{
        Rig r;State s=state(t);const View& v=view(shot(t));const Where w=where(t);V c=lens.target;
        const float span=std::clamp((aspect>1?v.width:v.width*1.5f)*.80f,1700.f,5200.f);
        if(w==DARK){
            V at=okafor.mark(t).at;const bool man=t<LEARN-.13f;
            const bool paid=t>SALARY-.13f&&t<HARDER-.13f; // wide enough for the envelope as well
            if(man)r.follow({at.x-1100,4600,5200},at+Y*1050+X*(paid?700.f:0.f),t>DREAM-.4f?620:paid?1750:760,s.key*(t>DREAM-.4f?.80f:1.35f),.8f,.02f,2400);
            else r.follow({0,5200,4200},{0,300,-500},2600,{.30f,.32f,.40f},.2f,.02f,3400);
            if(man)r.spot({at.x+900,2500,6500},at+Y*1000,12,8,s.key*.16f,0,0,.55f,.3f);
            if(t>NOSECOND-.1f)r.spot({1180,4600,600},{1180,100,-300},9,3,V{1.3f,1.2f,1.0f}*ss(NOSECOND-.05f,NOSECOND+.2f,t),0,.9f,.3f);
        }else{
            r.follow({-1900,4600,6600},{c.x*.7f,1000,c.z*.4f+100},3600,s.key,.0f,s.spill,span);
            if(t<IMAGINE||t>bar(1))r.spot({500,4300,5400},felix.mark(t).at+Y*1050,9,4,V{.36f,.31f,.25f},0,.10f,.35f);
        }
        auto lit=[](V q){return q.x+q.y+q.z>.004f;};
        const float flick=.88f+.07f*sinf(t*7.3f)+.05f*sinf(t*12.7f+1);
        if(w==ROOM){
            const float on=power(t);
            if(lit(s.cloth))r.spot({0,2700,1700},{0,1950,-2400},66,20,s.cloth*(.55f+.45f*on),0,0,.6f,.05f);
            // Firelight: the grate, the curtains, and later the whole back wall.
            const float curtain=std::max(strength(fires[1],t)*.10f,std::max(strength(fires[2],t)*.42f,strength(fires[3],t))),all=inferno(t);
            r.spot(HEARTH+V{0,420,420},HEARTH+V{120,150,2400},80,10,V{2.3f,.85f,.26f}*(.75f*flick*(1+all)),1500,.0f,.5f,.4f);
            if(curtain>.01f)r.spot({-2250,1100,-1150},{0,900,900},82,8,V{3.0f,1.05f,.30f}*(1.25f*curtain*flick),2900,.10f,.5f,.5f);
            if(all>.03f){r.spot({500,2300,-1250},{0,900,1400},84,6,V{2.6f,.82f,.22f}*(1.6f*all*flick),3400,.16f,.45f,.5f);
                r.spot({2700,1500,-900},{300,900,900},80,8,V{2.6f,.82f,.22f}*(1.1f*std::max(strength(fires[9],t),strength(fires[14],t))*flick),2600,.10f,.5f,.4f);}
            const float flashy=t<SHOUTED+.8f?ss(SHOUTED-.13f,SHOUTED+.07f,t)*expf(-std::max(0.f,t-SHOUTED-.07f)*3):0; // swells with the shout
            if(flashy>.02f)r.spot({0,2600,5200},{0,1300,0},40,20,V{1.3f,1.1f,.9f}*flashy,0);
        }else if(w!=DARK&&w!=SKYWARD){
            if(lit(s.cloth))r.spot({0,2700,1500},{0,1900,-2300},66,20,s.cloth*.95f,0,0,.6f,.05f);
            if(w==Y1921){float f=flash(t);if(f>.02f)r.spot({900,1700,300},{-420,1100,-700},60,20,V{3.2f,3.1f,2.8f}*f,0,0,.4f);}
            if(w==Y1912)r.spot(ada.mark(t).at+V{-260,560,320},ada.mark(t).at+V{0,500,0},85,5,V{2.0f,1.2f,.5f}*flick,900,.2f,.6f,.4f);
            if(w==Y1986)r.spot({1100,1500,-1500},{0,900,-300},70,20,V{.55f,.85f,1.35f}*.6f,2600,.35f,.4f);
            if(w!=Y1921)for(int k:{-1,1})r.spot({k*(WIDE+150),700,GAP+420},{0,700,800},80,10,V{2.4f,.8f,.22f}*((w==Y1912?.30f:w==Y1986?.45f:.6f)*flick),1700,0,.5f,.4f);
        }else if(w==SKYWARD)r.spot({900,4200,900},{500,1000,-400},60,20,V{1.1f,.72f,.34f},0,.0f,.5f);
        if(lit(s.right))r.spot({3400,3700,-1200},{100,1000,300},28,16,s.right,4200,.25f,.2f);
        if(lit(s.left)&&w!=ROOM)r.spot({-3400,3700,-1200},{-100,1000,300},28,16,s.left,4200,.25f,.2f);
        r.light.skyRGB=s.sky;r.light.rimRGB=(w==ROOM?mix(V{.30f,.26f,.22f},V{1.2f,.46f,.14f},inferno(t)):V{.32f,.29f,.25f}*sat(s.key.x*1.2f))*(w==DARK?.35f:1.f);
        r.air(s.haze,t);
        r.light.exposure*=lampsOut(t);return r.light;
    }

    // ================================================================ the frame
    int cast()const override{return 11;}
    // What hangs from a hand.
    static void hang(Mesh& g,const Pose& p,int hand,float size,Paint k,float water=1){V o=Props::grip(p,hand).o;pail(g,Frame{o-Y*(118*size)},size,k,water);}
    // The pail that is thrown: it swings with the arm, the water leaves it at `go`, and it comes back down empty, still rocking.
    static float slung(float t,float go){float to=smooth(sat((t-go+.25f)/.27f)),back=smooth(sat((t-go-.26f)/.50f)),after=std::max(0.f,t-go-.70f);return mix(-.34f,1.50f,to)*(1-back)+(after>0?.16f*sinf(8*after)*expf(-2.2f*after):0);}
    static float pailOf(const Part& p){return p.role==ADA?.52f:.80f;}
    static int pailHand(const Part& p){return p.role==JUNE||p.role==ADA?1:0;}                    // the one on the camera's side
    static Frame sling(const Pose& p,int hand,float t,float go){V z=p.bone[HIPS].z;z=unit(V{z.x,0,z.z});return Frame{Props::grip(p,hand).o,cross(Y,z),Y,z}.turn(X,-slung(t,go));}
    static void swung(Mesh& g,const Pose& p,const Part& who,Paint k,float t,float go){const float size=pailOf(who);pail(g,sling(p,pailHand(who),t,go)*Frame{{0,-118*size,0}},size,k,t<go?1:0);}
    static V mouth(const Part& p,float go){return sling(p.pose(go),pailHand(p),go,go).at({0,-118*pailOf(p),0});}
    // Set down beside a foot, empty.
    static void setDown(Mesh& g,const Part& p,float t,float x,Paint k){const float s=pailOf(p);pail(g,Frame{p.mark(t).at+V{x,151*s,70}}.turn(Y,.5f+x*.002f),s,k,0);}
    static void suitcase(Mesh& g,const Pose& p,int hand,unsigned k){V o=Props::grip(p,hand).o;Craft c(g);const V to=p.bone[HIPS].z;Frame f{o-Y*175};f=f.turn(Y,atan2f(to.x,to.z)-.85f);Scope s(g,f);c.box({0,0,0},{300,220,90},14,Paint(k,JERSEY,.7f));for(int x:{-1,1})c.box({x*90.f,0,0},{22,226,94},3,Paint(0x3a2218,MATTE,.6f));g.tube(16,6,[&](float u){float a=u*pi;return four(V{60*cosf(a),112+56*sinf(a),0},9);},Paint(0x3a2218,MATTE,.6f));}
    static void flute(Mesh& g,const Pose& p,int hand){V o=Props::grip(p,hand).o;Craft c(g);c.spin(o-Y*70,{{0,0},{26,0},{26,3},{4,9},{4,62},{20,80},{27,128},{25,128},{17,82},{0,70}},Paint(0xe8f0f0,GLAZE,.08f),20);g.oval(o+Y*30,{19,20,19},Paint(V{1.0f,.72f,.26f}*.9f,GLAZE,.1f),14,10);}
    // The butler's tray, and where the evening paper lies on it (from TAKE it is in the crooner's hands).
    static V tray(const Pose& p){return p.bone[WRIST_L].at({0,20,70});}
    static V onTray(const Pose& p){return tray(p)+V{0,40,170};}
    void build(Mesh& g,int part_,float t)override{
        const Shot& s=shots[shot(t)];const View& v=view(shot(t));const Where w=where(t);
        const float wide_=aspect>1?v.width:v.width*1.78f;
        auto grounded=[&](const Part& p){Moment m;m.ground=p.mark(t).at.y;return m;};
        // The rescue: carried in, thrown, and set down on the floor before anybody cheers.
        const bool in=s.t>bar(2)-.2f&&s.t<bar(3)-.2f,line=(s.t>bar(5)-.2f&&s.t<bar(6)-.2f)||s.t>bar(8)-.2f;const Paint steel(0xb9bfc4,STEEL,.34f),red(0xd23a2c,ENAMEL,.3f);
        if(part_==0){
            if(!(s.cast&J))return;
            const Outfit& wear=w==Y1921?REPORTER:w==Y1912?PASSENGER:w==Y1986?BRIDE:w==NOW?EVERYDAY:LADY;
            dressed(g,june,wear,t,grounded(june),[&](Mesh& q,const Pose& p){
                if(w==Y1912){if(t<FRIEND-.13f||t>WAIT-.13f)flute(q,p,t>WAIT-.13f?0:1);else art.flat(q,art.pass,held(p,0,Z,6),.56f,6);}
                if(w==NOW)suitcase(q,p,0,0xc0553a);
                if(w==Y1921&&t<POISONED-.13f){Frame f=Props::grip(p,1);V o=f.o;q.rod(o-Y*60,o+Y*190,13,Paint(0x231f22,ENAMEL,.4f),10);Craft(q).box(o+V{0,200,0},{230,16,90},4,Paint(0xc8ccd0,STEEL,.3f));float k=flash(t);if(k>.03f)art.shine(q,art.flash,Frame{o+V{0,215-250*2.0f*k,60}},2.0f*k,1.5f*k);}
                if(in)for(int h=0;h<2;h++)hang(q,p,h,.80f,steel);else if(s.t>bar(4)-.2f&&s.t<bar(5)-.2f)swung(q,p,june,steel,t,THROW[JUNE]);else if(line)setDown(q,june,t,300,steel);
            });
        }else if(part_==1){
            if(!(s.cast&F))return;
            dressed(g,felix,CROONER,t,grounded(felix),[&](Mesh& q,const Pose& p){
                if(t>TAKE&&t<TEENY-.13f){Frame l=held(p,0,Z,0),r=held(p,1,Z,0);const bool far=t<CHANCE-.13f;V o=(l.o+r.o)*.5f+V{0,far?-300.f:-275.f,26};float turn=far?.16f:.06f,mm=.50f;
                    if(t<TAKE+TAKING){const float u=smooth((t-TAKE)/TAKING);o=mix(onTray(okafor.pose(t)),o,u)+Y*(70*sinf(u*pi));turn=mix(-pi*.5f,turn,u);mm=mix(.42f,mm,u);} // off the tray and up to his eyes
                    art.flat(q,art.news,Frame{o}.turn(X,turn),mm,3);}
                if(t>SHOUTED-.12f&&t<bar(1)-.09f){ // rolled up, the evening paper makes a megaphone
                    V a=p.bone[HEAD].at({0,-20,150});V d=unit(V(p.bone[HEAD].dir({0,.02f,1})));V x=unit(cross(Y,d)),y=cross(d,x);
                    q.patch(36,10,[&](float u,float z){float an=u*tau,rr=mix(34.f,120.f,z);return Vertex(a+d*(z*340)+x*(rr*sinf(an))+y*(rr*cosf(an)),Paint(0xf4ebd6,PAPER,.8f),Q{u*400,z*300,0,0});},true);}
                if(in)for(int h=0;h<2;h++)hang(q,p,h,.80f,steel);else if(s.t>bar(3)-.2f&&s.t<bar(4)-.2f)swung(q,p,felix,steel,t,THROW[FELIX]);else if(line)setDown(q,felix,t,300,steel);
            });
        }else if(part_==2){
            if(!(s.cast&O))return;
            const Outfit& wear=w==Y1921||(t>FREON-.13f&&t<OZONE-.13f)?CHEMIST:w==Y1912?MILLIONAIRE:w==Y1986?(t<READ-.13f?GROOM:OFFICIAL):w==NOW||w==DARK?EVERYDAY:BUTLER;
            dressed(g,okafor,wear,t,grounded(okafor),[&](Mesh& q,const Pose& p){
                if(w==ROOM&&t<CHANCE-.13f&&t>BUT-.13f){Craft(q).cylinder(tray(p)+Y*30,190,12,Paint(0xc8ccd0,STEEL,.2f),40,4);if(t<=TAKE)art.flat(q,art.news,Frame{onTray(p)}.turn(X,-pi*.5f),.42f,4);}
                if(w==Y1921&&t<HUM-.13f&&t>NOTION+.3f)leadCan(q,held(p,1,Z,70,0),t);
                if(w==Y1921&&t>POISONED-.13f){Frame h=p.bone[HEAD];Craft c(q);Scope at(q,h);q.oval({0,150,-6},{112,62,112},Paint(0x7fb6c8,CLOTH,.7f),24,14);c.cylinder({0,206,-6},34,26,gilt,20,6);q.rod({22,-62,128},{90,-40,215},7,Paint(0xf4f4f0,GLAZE,.1f),8);q.oval({90,-40,215},{9,9,9},Paint(0xc0281f,GLAZE,.2f),10,8);}
                if(w==Y1912)flute(q,p,0);
                if(w==Y1986&&t>READ-.13f&&t<HIGHLY+.9f)Props::stamp(q,Props::grip(p,1));
                if(w==NOW)suitcase(q,p,0,0x3a5a78);
                if(in)for(int h=0;h<2;h++)hang(q,p,h,.80f,steel);else if(s.t>bar(3)-.2f&&s.t<bar(4)-.2f)swung(q,p,okafor,steel,t,THROW[OKAFOR]);else if(line)setDown(q,okafor,t,300,steel);
            });
        }else if(part_==3){
            if(!(s.cast&A))return;
            dressed(g,ada,SAILOR,t,grounded(ada),[&](Mesh& q,const Pose& p){
                if(w==Y1912){V o=Props::grip(p,1).o-Y*120;Craft c(q);c.cylinder(o-Y*70,58,16,gilt,24,4);c.cylinder(o+Y*62,58,16,gilt,24,4);q.oval(o,{44,56,44},Paint(V{1.9f,1.15f,.42f},LAMP,.3f),18,12);for(int k=0;k<4;k++){float a=k*pi/2+.4f;q.rod(o+V{52*sinf(a),-66,52*cosf(a)},o+V{52*sinf(a),62,52*cosf(a)},4,gilt,6);}q.tube(16,6,[&](float u){float a=u*pi;return four(o+V{44*cosf(a),70+46*sinf(a),0},5);},gilt);}
                if(w==Y1986){Frame l=held(p,0,Z,0),r=held(p,1,Z,0);Frame m;m.o=(l.o+r.o)*.5f;dosimeter(q,m*Frame{{0,-100,44}}.turn(X,.08f),t);}
                const bool bucket=(t>burning(CH2)+.21f&&t<calmest(CH2)-.13f);
                if(bucket)hang(q,p,1,.52f,Paint(0xd23a2c,ENAMEL,.3f));
                if(in)hang(q,p,1,.52f,red);else if(s.t>bar(4)-.2f&&s.t<bar(5)-.2f)swung(q,p,ada,red,t,THROW[ADA]);else if(line)setDown(q,ada,t,-230,red);
                if(t>bar(6)-.09f&&t<bar(7)){ // tipped over the last of it
                    float tip=smooth(sat((t-bar(6.36f))/.25f))*(1-smooth(sat((t-bar(6.72f))/.3f)));V o=Props::grip(p,1).o;Scope at(q,Frame{o}.turn(Z,-2.0f*tip));pail(q,Frame{{0,-118*.52f,0}},.52f,Paint(0xd23a2c,ENAMEL,.3f),tip<.3f?1:0);}
            });
        }
        else if(part_==4){if(w==ROOM){floor(g);wall(g,t,BACK);}else if(w==SKYWARD)skyward(g,t);else if(w!=DARK)floor(g);}
        else if(part_==5){if(w==ROOM){fireplace(g,t);dial(g,t);windows(g,t);}}
        else if(part_==6){if(w==ROOM){gallery(g,t);chandelier(g,t);standards(g,t);palm(g,t);if(wide_>4000||aspect<1)portal(g);}else if(w!=DARK&&w!=SKYWARD&&(wide_>4600||aspect<1))portal(g);else if(w==SKYWARD&&aspect<1)portal(g);}
        else if(part_==7){if(w==ROOM){pianola(g,t);if((t<POISONED||t>CH1-1)&&(t<ROUNDS-.13f||t>TODAY-.13f))microphone(g);fridge(g,t);radio(g,t);rope(g,t);}}
        else if(part_==8){
            if(w==Y1921)world21(g,t);else if(w==Y1912)world12(g,t);else if(w==Y1986){world86(g,t);
                float d=enter(t,HIGHLY-.04f,.24f,.3f);if(t>HIGHLY-.05f)art.flat(g,art.emotional,Frame{{-380,SILL+1010+(1-d)*1900,-250}}.turn(Z,-.05f*d),1.15f,14);}
            else if(w==NOW)worldNow(g,t);else if(w==DARK)dark(g,t);
        }
        else if(part_==9){if(w==ROOM){for(size_t i=0;i<fires.size();i++)blaze(g,fires[i],t,int(i));sparkFlies(g,t);}}
        else{
            if(w!=ROOM)return;
            const float c=CH2,drop=enter(t,t0("ten percent",c)-.12f,.42f,.14f);
            if(t>ten(c)-.13f&&t<t0("i don't want",c+2)-.13f)art.flat(g,art.poster,Frame{{900,(aspect>1?700:420)+(1-drop)*2600,560}}.turn(Y,-.10f),aspect>1?.90f:1.12f,16);
            if(t>SHOUTED-.11f&&t<bar(1)-.09f){float a=enter(t,SHOUTED-.04f,.16f,.35f);Frame f=Frame{{-760,1080,1130}}.turn(Z,.03f);art.flat(g,art.fire,f*Frame{{1500*1.55f*.5f*a,-120*a,0}},1.55f*a+.01f,24);}
            crowd(g,t);steam(g,t);
            for(auto& q:thrown()){const float u=(t-q.at)/.62f;if(u>0&&u<1.25f)splash(g,q.who?mouth(*q.who,q.at):q.a,q.b,u,q.size);}
        }
    }
    void leadCan(Mesh& g,Frame at,float t)const{
        float tip=smooth(sat((t-t0("lead",LEAD)+.05f)/.4f));Frame f=at.turn(Z,-1.25f*tip);Scope s(g,f);Craft c(g);
        c.box({0,60,0},{130,190,80},10,Paint(0xb9bfc4,STEEL,.35f));c.cylinder({30,164,0},17,30,gilt,18,4);art.flat(g,art.labelLead,Frame{{0,2,42}},.40f,3);
        if(tip>.8f){V o=f.at({30,182,0});float d=o.y-hood().y;Scope w(g,Frame{});g.tube(14,8,[&](float u){return four(V{o.x+60*powf(u,.5f),o.y-d*u*u-20*u,o.z},9-3*u);},Paint(0xc88a2a,GLAZE,.10f));}
    }
    // The first spark: out of the grate, over the rug, and onto the curtain.
    void sparkFlies(Mesh& g,float t)const{
        float u=(t-SPARK+.55f)/.62f;if(u<0||u>1)return;V a=HEARTH+V{-200,360,240},b=fires[1].at;V p=mix(a,b,u)+Y*(330*sinf(pi*u));
        for(int i=0;i<7;i++){float q=std::max(0.f,u-.035f*i);V o=mix(a,b,q)+Y*(330*sinf(pi*q));float r=15*(1-i/7.5f);g.oval(o,{r,r,r},Paint(V{2.0f,1.0f,.30f}*(1-i*.11f),LAMP,.4f),8,6);}(void)p;
    }
};
} // namespace jf::numbers
