#pragma once
// No. 09, Could a Superintelligence Do That?: a live television quiz in 1962. The Hostess (June) puts five tricks to
// Mr. Soberskeptic (Felix), who says each one can't be done. Each one already has been. Dr. Okafor announces, Ada is the
// stagehand. quiz-art.hpp: every drawing and word. quiz-sets.hpp: what the scenery does. This file: the playing, the
// lens and the light. Cues hang on sung words, never on bare seconds.
#include "quiz-sets.hpp"
#include "staged.hpp"

namespace jf::numbers {
struct Quiz:QuizSets,Staged {
    enum {J=1,F=2,O=4,A=8,DUO=O|A,ALL=15};
    Part june{JUNE,S,S.voice("lead"),1.f},felix{FELIX,S,S.voice("duet"),2.7f},okafor{OKAFOR,S,S.voice("spoken"),4.1f},ada{ADA,S,-1,5.3f};
    const V HOUSE{0,1450,7000};
    const V CENTRE{0,0,760},DEMO{-1375,0,130};
    V STAND,duoO{-2470,0,210},duoA{-1985,280,150};
    const Arm BEHIND{{.26f,-.66f,-.34f},{-.18f,-.95f,-.10f},{.10f,-.10f,1},{.86f,-.10f,-.50f},GRIP}; // a hand behind the hip, with something in it
    const V ASIDE{-1230,0,330};                         // beside the card, when a question is read out

    Quiz(){
        white=art.blank_();
        STAND=Frame{PODIUM}.turn(Y,PODIUM_YAW).at({0,0,-345});
        const float backing=S.voice("backing"),choir=S.voice("choir");
        okafor.singing={P{0,float(S.voice("spoken"))},P{CH1-1,backing},P{TOO-.2f,choir},P{TOO+1.9f,backing},P{FLOOR-.3f,choir},P{FINAL-.2f,backing}};
        ada.singing={P{0,-1},P{CH1-1,backing},P{TOO-.2f,choir},P{TOO+1.9f,backing},P{FLOOR-.3f,choir},P{FINAL-.2f,backing}};
        june.singing={P{0,float(S.voice("lead"))},P{FLOOR-.3f,choir},P{FINAL-.2f,float(S.voice("lead"))}};
        felix.singing={P{0,float(S.voice("duet"))},P{FLOOR-.3f,choir},P{FINAL-.2f,-1}};
        for(auto* p:company())p->place(-1,{0,-6000,0},0);
        felix.place(-.9f,STAND,PODIUM_YAW);okafor.place(-.9f,duoO,.30f);ada.place(-.9f,duoA,.06f);
        for(auto* p:company())p->at(-1).arms(DOWN).face(CALM).look(HOUSE).over(.1f);
        opening();chorus(CH1,0);one();two();chorus(CH2,1);three();bonus();bridge();answer();last();signoff();
        lamps();settle();length=S.duration;
        for(auto* p:company())p->settleCuts(cutting());
    }
    vector<Part*> company(){return {&june,&felix,&okafor,&ada};}
    V to(const Part& p,float t,float up=0)const{return p.mark(t).at+V{0,(p.role==JUNE?1290.f:p.role==FELIX?1360.f:p.role==OKAFOR?1330.f:880.f)+up,60};}

    // ================================================================ the opening
    void opening(){
        shoot(0,O,{{-2330,1230,300},1500,.10f,.02f,.05f},{{-2370,1240,300},1050,.10f,.02f,.05f});
        shoot(SHOWTIME-.12f,F|O|A,{{0,1440,0},7300,0,.03f,.06f},{{-750,1750,0},4800,0,.03f,.05f});
        shoot(SUPER-.55f,DUO,{{-1720,1080,330},2700,.10f,.02f,.05f},{{-1650,1230,330},2250,.10f,.02f,.05f});
        shoot(SCARY-.75f,DUO,{{-2260,1260,300},1250,.06f,.0f,.06f},{{-2230,1200,300},1050,.06f,.0f,.05f});
        shoot(ALWAYS-1.62f,F|O|A,{{-1500,1700,-200},3500,-.20f,-.02f,.05f},{{-2000,1700,-100},1900,-.10f,-.02f,.05f});
        shoot(PLEASE-.15f,J|F|O|A,{{0,1360,100},6600,0,.03f,.14f},{{0,1500,100},3600,0,.03f,.12f});
        shoot(t0("hostess!")+.25f,J,{{0,980,0},3100,0,.02f,-.10f},{{0,980,0},1800,0,.02f,-.08f});
        shoot(17.35f,J,{{130,1130,760},2350,0,.02f,.05f},{{180,1250,760},2150,0,.02f,.04f});
        shoot(19.25f,F,{{1800,1130,150},1900,-.20f,.02f,.05f},{{1800,1150,150},1300,-.20f,.02f,.05f});

        okafor.at(0).left(CHESTED).right(CUP).face(EARNEST).look(HOUSE).head(-.02f,.10f,.03f).over(.1f);
        okafor.at(LIVE-.15f).right(ALOFT).face(BEAM).spine(-.03f,0,0,.25f).head(-.06f,.05f,0).over(.5f);
        okafor.at(SHOWTIME-.05f).right(WELCOME).left(OFFER).face(DELIGHT).look(HOUSE).over(.45f);
        okafor.at(t0("ask if")).left(CHESTED).right(OFFER).face(ARCH).over(.5f);
        okafor.at(SUPER-.3f).left(OFFER).right(DOWN).look({-1100,1300,300}).face(EARNEST).over(.4f);
        okafor.at(SCARY-.45f).arms(with(PAW,SPRAY)).face(SHOCK).spine(.10f,0,0,0).head(.06f,0,-.10f).look(HOUSE).over(.35f);
        okafor.at(t0("stuff")+.25f).face(SLY).over(.4f);
        okafor.at(ALWAYS-1.3f).left(HIP).right(WAG).face(SLY).spine(0).head(0,.2f,0).over(.45f);
        okafor.at(ALWAYS-.10f).right(ALOFT).face(BEAM).look({-2060,2500,-800}).head(-.12f,.2f,0).over(.35f,.08f);
        okafor.at(PLEASE-.05f).left(CUP).right(PRESENT).face(DELIGHT).look({0,1000,-200}).head(0,.3f,0).over(.5f);
        // Ada puts up the card on the word.
        ada.at(0).arms(DOWN).face(CALM).over(.1f);
        ada.at(SUPER-.55f).left(ALOFT).right(DOWN).face(DELIGHT).look({-1100,1300,300}).over(.25f);
        ada.at(SCARY+.1f).look(to(okafor,5)).face(ARCH).over(.4f);
        ada.at(t0("stuff")+.5f).arms(DOWN).face(DELIGHT).look(HOUSE).over(.4f);
        ada.at(ALWAYS-.05f).arms(VEE).face(BEAM).over(.35f,.1f);ada.at(PLEASE).arms(DOWN).look({0,1000,-200}).over(.5f);
        ada.at(t0("hostess!")).arms(with(HEART,FLAT)).face(BEAM).over(.4f);
        // The Skeptic checks his bow tie and finds the whole thing beneath him.
        felix.at(0).arms(DOWN).face(CALM).look(HOUSE).over(.1f);
        felix.at(SHOWTIME+.6f).arms(FOLD).face(ARCH).head(-.06f,.05f,.06f).over(.6f);
        felix.at(ALWAYS+.1f).face(SCOLD).look({-2060,2500,-800}).over(.4f);
        felix.at(19.0f).arms(DOWN).face(SMUG).head(0,.10f,0).look(HOUSE).over(.1f);
        felix.at(19.45f).right(SPECS).left(HIP).head(.05f,.05f,-.04f).over(.45f);
        felix.at(20.2f).right(DOWN).face(SMUG).head(-.08f,.0f,.05f).over(.5f);
        // The Hostess comes round on the revolve.
        june.place(PLEASE-.13f,plinth(PLEASE+2).at({0,0,-40}),angle(PLEASE+2)-pi);
        june.rides.push_back({PLEASE-.13f,PLEASE+2,[this](float t){return plinth(t).at({0,0,-40});},0,[this](float t){return angle(t)-pi;}});
        june.at(PLEASE).left(HIP).right(ALOFT).face(BEAM).spine(-.04f,.05f,0,.3f).hips({0,0,0},.15f,-.05f).head(-.05f,.05f,.06f).look(HOUSE).over(.1f);
        june.go(t0("hostess!")+.45f,16.95f,{-40,150,360},0);june.go(16.96f,17.9f,{-330,0,760},0);
        june.at(t0("hostess!")+.5f).right(WELCOME).left(DOWN).face(DELIGHT).spine(0,0,0,.2f).hips({0,0,0}).head(0,0,-.04f).over(.5f);
        june.at(16.9f).arms(DOWN).face(DELIGHT).over(.1f);
        june.at(17.45f).right(HIP).left(PRESENT).face(SLY).head(.02f,.18f,.08f).over(.4f);
        june.at(18.7f).face(ARCH).head(.04f,0,-.08f).over(.4f);
        for(auto* p:company())p->feel(SHOWTIME,.35f);
        june.feel(PLEASE,.5f);okafor.feel(SCARY-.6f,.1f);okafor.feel(ALWAYS-.3f,.7f);
    }

    // ================================================================ the question everyone sings
    void chorus(float c,int n){
        const float doThat=t0("do that!",c),again=t0("could a",c+1),ding=t0("ding",c),law=t0("if the laws",c),phys=t0("physics",c),smart_=t0("smart",c),could=t0("could it",c),would_=t0("would it",c),dont=t0("don't",c);
        const float s=n?-1:1;
        const V spot{s*(n?180.f:120.f),0,790};
        // Ch. 1 meets everyone; ch. 2 comes at them from the other side, closer.
        if(!n){
            shoot(c-.20f,ALL,{{0,1220,300},6100,0,.03f,.05f},{{-100,1500,400},3100,0,.03f,.05f});
            shoot(again-.10f,J,{{60,1010,700},2500,.10f,.02f,.05f},{{120,1000,700},1650,.10f,.02f,.05f});
        }else{
            shoot(c-.20f,J|F,{{800,1080,400},3500,-.22f,.03f,.05f},{{760,1160,500},2900,-.16f,.03f,.05f});
            shoot(again-.10f,ALL,{{0,1260,200},6400,.05f,.03f,.05f},{{0,1500,300},3300,.05f,.05f,.05f});
        }
        shoot(ding-.10f,DUO,{{-1930,1080,330},1950,.10f,.02f,.03f},{{-1950,1050,330},1350,.10f,.02f,.03f});
        shoot(law-.05f,J,{{s*120,1330,700},2700,s*.05f,.02f,.05f},{{s*120,1280,700},2250,s*.03f,.02f,.05f});
        shoot(could-.12f,J,{{s*140,1250,760},1350,s*.12f,.0f,.05f},{{n?-300.f:10.f,1200,760},1190,s*.12f,.0f,.05f});
        shoot(dont-.10f,DUO,{{-2170,1150,300},1500,.08f,.02f,.04f},{{-2210,1150,300},1150,.08f,.02f,.04f});

        june.place(c-.21f,spot,0);june.feel(c-.3f,.9f);
        june.at(c-.3f).arms(HIP).face(BEAM).spine(-.02f,0,0,.25f).head(-.04f,0,.05f*s).look(HOUSE).over(.1f);
        june.at(t0("superintelligence",c)).left(s>0?HIP:PRESENT).right(s>0?PRESENT:HIP).face(DELIGHT).head(0,-.12f*s,.06f).over(.5f);
        june.at(t0("do that",c)-.1f).left(s>0?HIP:ALOFT).right(s>0?ALOFT:HIP).face(ARCH).head(-.10f,-.1f*s,0).over(.35f,.08f);
        june.at(again-.05f).left(s>0?PRESENT:HIP).right(s>0?HIP:PRESENT).face(DELIGHT).spine(0,.05f*s,.10f*s,.2f).head(.02f,.12f*s,.08f*s).over(.45f);
        june.at(t0("do that",again)-.1f).arms(OFFER).face(HOPE).spine(.05f,0,0,.2f).head(.04f,0,-.08f).over(.4f);
        june.at(law).left(WAG).right(HIP).face(SLY).spine(0).head(.03f,.05f,.05f).over(.45f);
        june.at(phys-.12f).left(ALOFT).face(DELIGHT).head(-.08f,.12f,.02f).look({620,2150,700}).over(.4f);
        june.at(smart_-.12f).left(HIP).right(ALOFT).head(-.08f,-.12f,-.02f).look({-620,2150,700}).over(.4f);
        june.at(t0("to try",c)).left(SHRUG).right(BEHIND).face(SLY).head(.02f,0,.08f).look(HOUSE).over(.4f);
        june.at(could-.06f).left(WELCOME).face(ARCH).head(.04f,0,-.06f).over(.3f);
        june.at(would_-.16f).left(HIP).right(CARD).face(SLY).head(.04f,-.10f,.08f).over(.28f);
        june.at(dont+.5f).face(ARCH).over(.3f);
        // The two at the microphone.
        for(auto* p:{&okafor,&ada}){p->feel(c-.3f,.9f);p->at(c-.3f).arms(DOWN).face(DELIGHT).spine(0).head(0).look({0,1200,900}).over(.1f);}
        okafor.at(doThat-.18f).left(CUP).right(PRESENT).face(BEAM).look(HOUSE).head(.02f,.10f,-.05f).over(.3f,.1f);
        ada.at(doThat-.18f).arms(with(AHEAD,POINT)).face(BEAM).look(HOUSE).head(0,0,.08f).over(.25f,.1f);
        okafor.at(doThat+.7f).arms(DOWN).face(DELIGHT).look({0,1200,900}).over(.5f);
        ada.at(doThat+.6f).arms(DOWN).face(DELIGHT).over(.4f);
        okafor.at(ding-.25f).left(WAG).right(HIP).face(DELIGHT).look(BELL+V{0,800,0}).over(.3f);
        tapBell(ding);
        okafor.at(could-.1f).right(WELCOME).left(OFFER).face(DELIGHT).look({-2060,2500,-800}).head(-.08f,.1f,0).over(.3f);ada.at(could-.1f).arms(VEE).face(BEAM).over(.3f);
        okafor.at(dont-.16f).left(HUSHED).right(DOWN).face(SLY).spine(.06f).head(.05f,.05f,-.08f).look(HOUSE).over(.14f);
        ada.at(dont-.16f).right(HUSHED).left(DOWN).face(ARCH).spine(.06f).head(.05f,-.05f,.08f).look(HOUSE).over(.14f);
        // The Skeptic will not dance.
        felix.feel(c-.3f,.12f);
        felix.at(c-.3f).arms(FOLD).face(n?WORRY:ARCH).head(-.05f,.12f,.05f).look({0,1200,800}).over(.1f);
        if(n){felix.at(again-.2f).right(SPECS).left(DOWN).face(SCOLD).head(.05f,0,0).look(HOUSE).over(.4f);felix.at(law).arms(FOLD).over(.5f);}
    }
    // Ada brings her palm down on the bell, twice.
    void tapBell(float ding){
        float second=t0("ding",ding+.05f);
        auto touch=[=,this](float t){float up=std::min(fabsf(t-ding),fabsf(t-second));V o=BELL+V{-14,650+138+22+90*sat(up/.10f),6};
            Frame f=Frame::look(o,unit(V{.95f,-.12f,.18f}),Y);f.o=o-f.z*70;return f;};
        ada.holds.push_back({0,ding-.16f,second+.22f,touch,FLAT,.36f});
        ada.at(ding-.35f).face(BEAM).spine(.10f,.10f,.10f,0).head(.05f,.22f,.05f).look(BELL+V{0,760,0}).over(.3f);
        ada.at(second+.25f).arms(DOWN).face(DELIGHT).spine(0).head(0).look(HOUSE).over(.4f);
    }
    // A hand on the podium's button.
    void press(float t){
        Frame f=Frame{PODIUM}.turn(Y,PODIUM_YAW);
        felix.holds.push_back({1,t-.04f,t+.20f,[=](float s){V o=f.at(BUTTON+V{0,54+90*sat((t-s)/.16f),0});Frame h=Frame::look(o,unit(f.z*.94f-Y*.24f),Y);h.o=o-h.z*70;return h;},FLAT,.32f});
        felix.at(t-.28f).spine(.20f,-.05f,0,0).head(.02f,.05f,0).over(.26f,.02f);
        felix.at(t+.30f).spine(0).over(.45f);
    }
    // Everyone finds their place for a question; June goes to the exhibit's side.
    void set(float cut,float feelJ=.3f){
        june.place(cut-.01f,ASIDE,.22f);june.feel(cut,feelJ);
        for(auto* p:{&okafor,&ada}){p->feel(cut,.15f);p->at(cut-.1f).arms(DOWN).face(DELIGHT).spine(0).head(0).look({0,900,-200}).over(.1f);}
        felix.feel(cut,.1f);felix.at(cut-.1f).arms(DOWN).face(SMUG).spine(0).head(0,.10f,0).look({0,1100,100}).over(.1f);
    }

    // ================================================================ question one
    void one(){
        set(Q1-.22f);
        shoot(Q1-.22f,J|F,{{80,1090,-100},4700,0,.03f,.05f},{{-260,1200,0},2650,0,.03f,.05f});
        shoot(PHONE-.10f,J,{{-250,850,-100},3300,.06f,.03f,.05f},{{-420,980,-100},2850,.04f,.03f,.05f});
        shoot(t0("with a tiny")-.05f,0,{{120,915,80},1150,.10f,.02f,.10f},{{120,850,80},900,.10f,.02f,.10f});
        shoot(FILM-.12f,0,{{430,820,0},2100,-.22f,.05f,.05f},{{400,850,0},1500,-.22f,.05f,.05f});
        shoot(t0("can you",FILM)-.10f,J,{{-700,1060,-50},2400,.10f,.02f,.06f},{{-820,950,-50},1500,.10f,.02f,.06f});
        shoot(PFFT-.14f,F,{{1790,1180,130},1550,-.24f,.0f,.05f},{{1800,1180,130},1100,-.24f,.0f,.05f});
        shoot(BUZZ1-.12f,0,{{330,850,60},1650,-.06f,.02f,.10f},{{330,860,60},1250,-.06f,.02f,.08f});
        shoot(HUMANS-.10f,J,{{-120,1060,0},3300,.04f,.03f,.05f},{{180,1080,0},2300,0,.03f,.05f});
        shoot(FACTS-.10f,F,{{1770,1190,130},1450,-.30f,.0f,.04f},{{1790,1190,130},1050,-.30f,.0f,.04f});
        shoot(FACT-.10f,J|F,{{1330,1130,300},2500,-.10f,.02f,.05f},{{1420,1150,300},1650,-.10f,.02f,.05f});

        june.at(Q1-.3f).left(PRESENT).right(HIP).face(BEAM).spine(-.03f,.04f,.05f,.25f).head(-.04f,-.1f,.05f).look(HOUSE).over(.1f);
        june.go(Q1+.2f,PHONE+.35f,DEMO,.62f);
        june.at(Q1+.5f).left(DOWN).right(DOWN).face(DELIGHT).spine(0).head(0).look({-300,900,-100}).over(.4f);
        june.at(t0("phone",PHONE)-.2f).left(PRESENT).face(DELIGHT).look({-640,900,-150}).head(0,.1f,.05f).over(.4f);
        june.at(t0("speaker",PHONE)-.25f).left(with(WELCOME,OPEN)).face(ARCH).look({120,1000,0}).spine(.03f,.04f,.1f).over(.4f);
        june.at(FILM).left(AHEAD).right(HIP).face(SLY).look({800,700,300}).over(.4f);
        june.at(t0("steal",FILM)-.25f).left(with(TINY,PINCH)).face(SLY).spine(.08f,.05f,.05f).head(.05f,-.25f,.10f).look(HOUSE).over(.4f);
        june.at(t0("tonight",FILM)).left(PRESENT).face(ARCH).head(0,-.1f,-.06f).over(.4f);

        felix.at(PFFT-.12f).arms(DOWN).face(SCOLD).head(-.06f,.05f,0).look(to(june,PFFT)).over(.1f);
        press(PFFT+.52f);
        felix.at(PFFT+.02f).left(SHRUG).face(ARCH).head(-.06f,.12f,.12f).over(.35f);
        felix.at(PFFT+.95f).arms(SHRUG).face(SMUG).head(0,.05f,.10f).look(HOUSE).over(.5f);
        felix.at(t0("spill")).right(TINY).left(HIP).face(SMUG).head(.03f,.0f,-.05f).over(.45f);

        june.place(BUZZ1-.13f,DEMO+V{30,0,20},.62f);
        june.at(BUZZ1-.2f).left(PRESENT).right(HIP).face(DELIGHT).spine(0).head(0,.1f,0).look({120,895,60}).over(.1f);
        june.at(HUMANS+.25f).left(WAG).face(SLY).head(.02f,-.35f,.06f).look(HOUSE).over(.4f);
        june.at(t0("phone!",HUMANS)-.1f).left(ALOFT).face(BEAM).look({40,1500,250}).head(-.1f,.05f,0).over(.4f);
        june.go(HUMANS+2.3f,FACT-.3f,{1030,0,560},.50f);

        felix.at(FACTS-.12f).left(FOLD_OVER).right(DOWN).face(SHOCK).head(-.05f,.1f,0).look({0,1300,300}).over(.1f);
        felix.at(FACTS+.1f).left(HIP).right(with(PRESS,FLAT)).face(SCOLD).spine(.08f).head(.06f,0,-.05f).look(HOUSE).over(.35f);
        felix.at(t0("facts",FACTS)-.05f).right(WAG).head(.02f,.05f,.05f).over(.3f);
        june.place(FACT-.11f,{1010,0,560},.50f);
        june.at(FACT-.2f).arms(HIP).face(SLY).head(0,.05f,.08f).look(to(felix,FACT)).over(.1f);
        june.at(FACT+.05f).left(WAG).face(DELIGHT).spine(.06f,.03f,0,.1f).head(.03f,.05f,.10f).over(.35f);
        june.at(t0("already",FACT)-.1f).left(OFFER).right(HIP).face(BEAM).head(-.02f,-.3f,-.05f).look(HOUSE).over(.4f);
        felix.at(FACT+.45f).arms(DOWN).face(WORRY).head(.02f,.15f,0).look(to(june,FACT)).over(.4f);
        felix.at(t0("known!",FACT)).right(SPECS).face(WORRY).head(.08f,0,0).look({1700,700,900}).over(.4f);
    }

    // ================================================================ question two
    void two(){
        set(Q2-.20f);
        const V his{880,0,470};
        shoot(Q2-.20f,J|F|DUO,{{0,1200,0},6000,0,.03f,.05f},{{-220,1280,0},2700,0,.04f,.05f});
        shoot(RIP-.10f,J|F,{{-150,850,-50},3300,.05f,.04f,.04f},{{430,920,-50},2380,.03f,.04f,.04f});
        shoot(t0("speakers",RIP)-.10f,F,{{230,930,0},2650,-.10f,.03f,.05f},{{270,960,0},2120,-.10f,.03f,.05f});
        shoot(INSIDE-.10f,J,{{-560,960,-30},2650,.14f,.02f,.07f},{{-490,960,-30},2080,.14f,.02f,.06f});
        shoot(PEEP-.36f,J|F,{{40,930,0},3300,-.04f,.03f,.04f},{{270,980,0},2200,-.04f,.03f,.04f});
        shoot(DING2-.12f,J|F,{{-130,960,0},3480,0,.03f,.05f},{{270,980,0},2220,0,.03f,.05f});
        shoot(t0("work the")-.06f,0,{{-170,520,60},1650,.06f,.05f,.08f},{{-170,560,60},1300,.06f,.05f,.06f});
        shoot(HUM-.35f,0,{{170,620,60},1950,-.05f,.03f,.05f},{{230,640,60},1450,-.05f,.03f,.05f});
        shoot(TOO-.12f,ALL,{{0,1300,200},6600,0,.03f,.04f},{{330,1540,200},3900,0,.05f,.04f});
        shoot(OOH1-.08f,DUO,{{-2070,1110,320},1900,.10f,.02f,.05f},{{-2110,1110,320},1300,.10f,.02f,.05f});

        june.at(Q2-.3f).left(ALOFT).right(HIP).face(BEAM).spine(-.03f,.04f,.05f,.25f).head(-.05f,-.1f,0).look(HOUSE).over(.1f);
        june.place(RIP-.11f,DEMO,.62f);
        june.at(RIP-.2f).left(PRESENT).right(HIP).face(DELIGHT).spine(0).head(0,-.1f,.04f).look(HOUSE).over(.1f);
        june.at(part(1)-.2f).left(WAG).face(SLY).look({-170,900,0}).over(.35f);
        // He's delighted to break it: a tug for every part.
        felix.place(RIP-.11f,his+V{0,0,-20},-.72f);
        felix.at(RIP-.2f).arms(AHEAD).face(DELIGHT).spine(.10f,0,0,0).head(.05f,.05f,0).look({-100,700,0}).over(.1f);
        const V tug[4]={{-300,800,60},{160,700,80},{-240,560,80},{150,560,80}};
        for(int i=0;i<4;i++){float at=part(i);
            felix.at(at-.28f).left(with(AHEAD,GRIP)).right(with(AHEAD,GRIP)).face(SCOLD).spine(.22f,0,0,0).head(.08f,0,0).look(plinth(RIP+1).at(tug[i])).over(.22f,.02f);
            felix.at(at+.02f).left(with(OFFER,GRIP)).right(with(i&1?PRESENT:OFFER,GRIP)).face(BEAM).spine(-.06f,(i&1?.08f:-.08f),0,.1f).head(-.05f,0,.06f).over(.26f,.10f);}
        june.place(INSIDE-.11f,DEMO+V{90,0,60},.62f);
        june.at(INSIDE-.2f).left(TINY).right(HIP).face(HOPE).spine(.10f,.04f,.05f).head(.06f,.05f,.10f).look({-190,650,0}).over(.1f);
        june.at(t0("message",INSIDE)-.35f).left(CUP).face(ARCH).spine(.05f,.10f,.10f).head(0,.05f,.16f).over(.4f);
        june.at(t0("message",INSIDE)+.4f).left(SHRUG).face(SLY).head(0,-.3f,.05f).look(HOUSE).over(.35f);
        felix.place(PEEP-.37f,{620,0,420},-.35f);
        felix.at(PEEP-.45f).arms(STOPIT).face(SMUG).spine(0).head(0,.1f,0).look(HOUSE).over(.1f);
        felix.at(PEEP-.05f).arms(with(SHRUG,FLAT)).face(SMUG).head(-.04f,.05f,.08f).over(.3f);
        felix.at(t0("sealed")-.15f).left(HIP).right(BESIDE).face(SMUG).spine(-.03f,-.10f,0,.15f).head(-.05f,.0f,-.08f).look(HOUSE).over(.45f);
        june.place(PEEP-.37f,DEMO+V{90,0,60},.62f);
        june.at(PEEP-.45f).arms(HIP).face(SLY).spine(0).head(0,.05f,.10f).look({620,1360,420}).over(.1f);
        june.at(DING2-.05f).left(ALOFT).right(HIP).face(BEAM).head(-.05f,-.1f,0).look(HOUSE).over(.3f,.1f);
        felix.at(DING2+.12f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.08f,0,0,.1f).head(-.04f,.3f,0).look({-170,900,0}).over(.22f,.1f);
        felix.go(DING2+.35f,DING2+1.0f,{980,0,480},-.55f);

        june.place(TOO-.13f,{-520,0,760},.12f);felix.place(TOO-.13f,STAND,PODIUM_YAW);
        june.at(TOO-.2f).arms(WELCOME).face(BEAM).spine(-.03f,0,0,.3f).head(-.05f,0,0).look(HOUSE).over(.1f);
        felix.at(TOO-.2f).arms(DOWN).face(SHOCK).spine(0).head(0,.2f,0).look({0,1700,300}).over(.1f);
        felix.at(TOO+.9f).arms(FOLD).face(SCOLD).head(.05f,.05f,0).look(HOUSE).over(.5f);
        for(auto* p:{&okafor,&ada})p->at(TOO-.2f).arms(p==&ada?Arms(VEE):Arms(HIGH,VEE)).face(BEAM).head(-.04f).look(HOUSE).over(.1f);
        ooh(OOH1);
    }
    void ooh(float t){
        okafor.at(t-.24f).right(with(SHRUG,SPRAY)).left(CHESTED).face(SHOCK).spine(-.05f,.04f,0,.1f).head(-.06f,.05f,-.06f).look({0,1500,300}).over(.12f);
        ada.at(t-.15f).arms(CUE).face(SHOCK).head(-.05f,.0f,.05f).look(HOUSE).over(.12f);
        okafor.at(t+1.1f).face(DELIGHT).head(0,.1f,-.03f).over(.6f);ada.at(t+1.2f).face(DELIGHT).over(.5f);
    }

    // ================================================================ question three
    void three(){
        set(Q3-.18f);
        const float ten=t0("ten",COPYING),blade=t0("a blade");
        shoot(Q3-.18f,J|F,{{80,1090,-100},4700,.03f,.03f,.05f},{{-260,1200,0},2650,.03f,.03f,.05f});
        shoot(SMALLEST-.05f,J,{{-560,930,0},2700,.08f,.03f,.06f},{{-600,980,0},2000,.08f,.03f,.06f});
        shoot(t0("sunlight",SMALLEST)-.10f,J,{{-900,1130,100},1700,.16f,.0f,.05f},{{-985,1130,100},1230,.16f,.0f,.05f});
        shoot(COPYING-.12f,F,{{1780,1180,130},1550,-.24f,.0f,.04f},{{1800,1180,130},1100,-.24f,.0f,.04f});
        shoot(ten-.42f,J|F,{{100,1330,0},5700,0,.03f,.04f},{{500,1500,0},3900,0,.03f,.04f});
        shoot(OUTSIDE-.14f,J,{{-560,1010,0},2600,.06f,.02f,.10f},{{-600,1000,0},1900,.06f,.02f,.10f});
        shoot(blade-.12f,0,{{-60,1190,0},1500,.08f,-.02f,.08f},{{-230,1230,0},1350,.08f,-.02f,.06f});
        shoot(ALGAE-.10f,J,{{-330,860,0},3500,0,.02f,.05f},{{150,980,0},2300,0,.02f,.05f});
        shoot(t0("makes a",ALGAE)-.30f,0,{{600,780,0},2200,-.05f,.0f,.06f},{{620,920,0},1250,-.05f,.0f,.06f});
        shoot(OOH2-.10f,ALL,{{0,1290,200},6500,0,.03f,.05f},{{330,1540,200},3900,0,.04f,.05f});

        june.at(Q3-.3f).left(PRESENT).right(HIP).face(BEAM).spine(-.03f,.04f,.05f,.25f).head(-.05f,-.1f,.05f).look(HOUSE).over(.1f);
        june.place(SMALLEST-.06f,DEMO+V{150,0,120},.45f);
        june.at(SMALLEST-.15f).left(TINY).right(HIP).face(SLY).spine(.06f,.02f,0).head(.05f,-.15f,.08f).look(HOUSE).over(.1f);
        june.at(t0("copies",SMALLEST)-.2f).arms(FRAME).face(EARNEST).spine(0).head(0,-.1f,0).over(.4f);
        june.at(t0("sunlight",SMALLEST)-.15f).left(ALOFT).right(HIP).face(DELIGHT).head(-.10f,0,0).look({200,2400,1500}).over(.35f);
        june.at(t0("air",SMALLEST)-.15f).left(WELCOME).face(DELIGHT).head(0,-.05f,.05f).look(HOUSE).over(.35f);
        june.at(t0("soil",SMALLEST)-.15f).left(with(OFFER,PINCH)).face(ARCH).head(.10f,.05f,0).look({-600,700,700}).over(.35f);

        felix.at(COPYING-.2f).arms(FOLD).face(SCOLD).spine(0).head(0,.1f,0).look({-600,1300,100}).over(.1f);
        felix.at(COPYING+.15f).left(DOWN).right(WAG).face(SCOLD).head(-.03f,.05f,.05f).look(HOUSE).over(.4f);
        press(COPYING+.88f);
        felix.at(t0("fantasy",COPYING)-.05f).left(SHRUG).right(SHRUG).face(SMUG).head(-.05f,0,-.08f).over(.4f);
        june.place(ten-.43f,{-1640,0,460},.35f);
        june.at(ten-.5f).arms(HIP).face(ARCH).spine(0).head(0,.1f,0).look({500,1200,0}).over(.1f);
        june.at(ten+.35f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.10f,.05f,0).head(-.05f,.05f,.05f).over(.3f);
        june.at(ten+1.5f).arms(HIP).face(SLY).spine(0).head(.02f,-.15f,.08f).look(HOUSE).over(.5f);
        felix.at(ten-.2f).arms(VEE).face(BEAM).spine(-.05f,0,0,.2f).head(-.06f,.1f,0).look({500,1900,0}).over(.4f,.08f);
        felix.at(t0("years",COPYING)-.1f).left(HIP).right(SPECS).face(SMUG).head(.03f,.05f,0).look(HOUSE).over(.45f);

        june.place(OUTSIDE-.15f,DEMO+V{130,0,140},.45f);
        june.at(OUTSIDE-.25f).left(with(OFFER,GRIP)).right(HIP).face(DELIGHT).spine(.05f).head(.03f,.1f,0).look({-120,900,0}).over(.1f);
        june.at(OUTSIDE+.02f).left(ALOFT).face(BEAM).spine(-.04f,.04f,.1f,.25f).head(-.06f,.05f,0).over(.35f,.08f);
        june.place(ALGAE-.11f,DEMO+V{-150,0,60},.55f);
        june.at(ALGAE-.2f).left(PRESENT).right(HIP).face(DELIGHT).spine(0).head(0,-.1f,.05f).look(HOUSE).over(.1f);
        june.at(t0("too small",ALGAE)-.15f).left(TINY).face(SLY).spine(.05f).head(.05f,-.1f,.10f).over(.35f);
        june.place(OOH2-.11f,{-980,0,560},.18f);
        june.at(OOH2-.2f).left(with(HUSHED,POINT)).right(HIP).face(SMUG).spine(0,0,0,.15f).head(0,.25f,.05f).look(to(felix,OOH2)).over(.1f);
        june.at(OOH2+.6f).arms(OFFER).face(SLY).head(0,.1f,.05f).look(HOUSE).over(.4f);
        felix.at(OOH2-.2f).left(HEART).right(DOWN).face(SHOCK).spine(0).head(0,.1f,0).look({640,1200,-100}).over(.1f);
        felix.at(OOH2+1.0f).arms(DOWN).face(WORRY).head(.10f,0,0).look({1700,700,900}).over(.6f);
        ooh(OOH2);
    }

    // ================================================================ the bonus round
    void bonus(){
        set(BONUS-.05f,.5f);
        const V near_{-1010,0,330};
        shoot(BONUS-.05f,ALL,{{0,1300,0},6600,0,.03f,.12f},{{-250,1400,0},2950,0,.03f,.08f});
        shoot(TREE-.10f,J,{{-420,830,0},3000,.08f,.03f,-.12f},{{-380,980,0},1900,.06f,.03f,-.12f});
        shoot(WHERE-.10f,J,{{-250,1050,0},3400,.04f,.02f,.05f},{{-260,1150,0},2300,.04f,.02f,.05f});
        shoot(SOIL-.11f,F,{{1500,1130,150},2300,-.18f,.0f,.03f},{{1560,1150,150},1550,-.18f,.0f,.03f});
        shoot(AIR-.11f,J,{{-560,1150,100},2500,.10f,.0f,.05f},{{-330,1200,100},2050,.08f,.0f,.05f});
        shoot(SPINS-.20f,J,{{-80,1150,0},4300,0,.02f,.06f},{{-150,1200,0},2900,0,.02f,.06f});
        shoot(t0("a factory",SPINS)-.08f,0,{{0,1230,0},2500,-.10f,.0f,-.10f},{{130,1230,0},2350,-.08f,.0f,-.08f});
        june.place(BONUS-.06f,ASIDE,.15f);
        june.at(BONUS-.15f).arms(VEE).face(BEAM).spine(-.05f,0,0,.35f).head(-.08f).look(HOUSE).over(.1f);
        okafor.at(BONUS-.15f).right(WELCOME).left(OFFER).face(BEAM).look(HOUSE).over(.1f);ada.at(BONUS-.15f).left(WELCOME).right(HIP).face(BEAM).look(HOUSE).over(.1f); // her head is at his shoulder: his near arm stays low, hers off him
        felix.at(BONUS-.15f).arms(DOWN).face(HOPE).head(0,.1f,0).look({0,1500,-300}).over(.1f);
        june.place(TREE-.11f,near_,.62f);
        june.at(TREE-.2f).left(with(OFFER,PINCH)).right(HIP).face(SLY).spine(.10f,.04f).head(.08f,.05f,.05f).look({-300,560,-100}).over(.1f);
        june.at(t0("seed",TREE)+.15f).left(PRESENT).spine(0).face(DELIGHT).head(-.02f,.05f,0).look({0,900,-100}).over(.45f);
        june.at(WHERE-.05f).left(SHRUG).right(SHRUG).face(ARCH).head(0,-.25f,.08f).look(HOUSE).over(.4f);
        june.at(t0("tons",TREE)-.15f).left(ALOFT).right(HIP).face(DELIGHT).head(-.08f,.05f,0).look({0,1500,-100}).over(.4f);
        june.at(t0("come from",TREE)).arms(HIP).face(SLY).head(.02f,.1f,.08f).look(to(felix,SOIL)).over(.4f);
        felix.at(SOIL-.2f).left(HIP).right(DOWN).face(HOPE).spine(0).head(0,.05f,0).look(HOUSE).over(.1f);
        press(SOIL-.02f);
        felix.at(SOIL+.02f).left(ALOFT).face(BEAM).head(-.05f,.05f,0).over(.2f,.1f);
        felix.at(SOIL+.42f).left(DOWN).face(WORRY).head(.06f,0,.05f).look({900,1150,300}).over(.2f);
        press(SUN-.02f);
        felix.at(SUN+.02f).left(ALOFT).face(HOPE).head(-.10f,0,-.04f).look({1400,2600,1500}).over(.2f,.1f);
        felix.at(SUN+.42f).left(HEART).face(SORROW).head(.08f,0,.06f).look({900,1150,300}).over(.25f);
        june.at(AIR-.2f).left(WAG).right(HIP).face(BEAM).spine(.04f).head(.02f,-.2f,.05f).look(HOUSE).over(.1f);
        june.at(t0("air!",AIR)-.12f).arms(WELCOME).face(BEAM).spine(-.04f,0,0,.3f).head(-.08f,0,0).look({-700,1700,900}).over(.35f,.08f);
        june.at(SPINS).left(ALOFT).right(WELCOME).face(DELIGHT).head(-.06f,.1f,.04f).look({0,1400,-100}).over(.6f);
        june.at(t0("wood",SPINS)-.1f).left(PRESENT).right(HIP).look({0,900,-100}).head(0,.1f,0).over(.5f);
        june.feel(SPINS,.6f);
    }

    // ================================================================ 2008
    void bridge(){
        const V spot{-430,0,820};
        const float yrs=t0("years",THOUSAND),clever=t0("however");
        shoot(BACK-1.0f,J,{{-100,1250,300},4200,0,.02f,.10f},{{-250,1250,300},2300,0,.02f,.10f});
        shoot(SWORE-.35f,J,{{-560,1200,860},1750,.0f,.0f,.05f},{{-540,1150,860},1400,.0f,.0f,.05f});
        shoot(PREDICT-.14f,J,{{0,1400,100},4000,0,.0f,.06f},{{-40,1450,100},2700,0,.0f,.06f});
        shoot(t0("never!",PREDICT)-.20f,J,{{-400,1270,860},1250,.10f,.0f,.05f},{{-420,1230,860},950,.10f,.0f,.05f});
        shoot(THOUSAND-.55f,J,{{-180,1180,500},2600,-.05f,.0f,.05f},{{-300,1200,500},1700,-.05f,.0f,.05f});
        shoot(FARTOO-.16f,J,{{-380,1260,860},1350,-.08f,.0f,.08f},{{-410,1220,860},980,-.08f,.0f,.08f});
        june.place(BACK-1.01f,spot,.06f);june.feel(BACK-1,.12f);
        june.at(BACK-1.1f).arms(DOWN).face(CALM).spine(0).head(.03f,0,.04f).look(HOUSE).over(.1f);
        june.at(BACK-.42f).right(CARD).left(HIP).face(SLY).head(.02f,.05f,.06f).over(.5f);
        june.at(t0("the experts")-.1f).face(ARCH).left(OFFER).head(0,-.05f,-.05f).over(.45f);
        june.at(SWORE).left(HIP).face(SLY).head(.03f,.08f,.06f).over(.4f);
        // She plays the expert: his glasses, his chin, his finger.
        june.at(PREDICT-.25f).arms(DOWN).face(SMUG).spine(-.05f,0,0,.2f).head(-.08f,.0f,0).look({0,1700,-100}).over(.1f);
        june.at(t0("shape",PREDICT)-.2f).left(PRESENT).head(-.12f,.1f,0).over(.5f);
        june.at(t0("never!",PREDICT)-.15f).left(HIP).right(STOPIT).face(ARCH).spine(.05f).head(.06f,-.05f,-.06f).look(HOUSE).over(.14f);
        june.at(THOUSAND-.4f).arms(FRAME).face(EARNEST).spine(0).head(0,0,.04f).over(.3f);
        june.at(yrs-.1f).arms(WELCOME).face(SHOCK).spine(-.05f).head(-.08f,.05f,0).over(.5f);
        june.at(FARTOO-.2f).left(SPECS).right(HIP).face(SMUG).spine(0,0,0,.1f).head(-.05f,.05f,.05f).over(.14f);
        june.at(FARTOO+.9f).left(WAG).face(ARCH).head(.05f,0,-.05f).over(.4f);
        june.at(clever-.1f).left(HIP).face(SMUG).head(-.08f,-.05f,.08f).over(.45f);
    }

    // ================================================================ AlphaFold, and the floor
    void answer(){
        const float mind=t0("a mind"),more=t0("do more");
        shoot(ALPHA-.30f,J,{{0,1035,-50},3800,0,.0f,.14f},{{-210,1360,-50},2700,0,.0f,.10f});
        shoot(NARROW-.10f,DUO,{{-2320,1120,320},1750,.10f,.02f,.04f},{{-2230,1130,320},1250,.10f,.02f,.04f});
        shoot(NOBEL-.12f,0,{{0,720,-250},1850,0,.0f,.06f},{{0,930,-250},1250,0,.0f,.06f});
        shoot(TWENTY-.10f,DUO,{{-2300,1140,320},1800,.06f,.02f,.04f},{{-2230,1150,320},1250,.06f,.02f,.04f});
        shoot(LIFE-.14f,J|DUO|F,{{0,1450,200},6900,0,.02f,.10f},{{330,1740,200},4050,0,.02f,.10f});
        shoot(mind-.10f,J,{{0,1300,800},2900,0,.0f,.06f},{{0,1150,800},1150,0,.0f,.04f});
        shoot(FLOOR-1.15f,ALL,{{0,820,900},4700,0,.12f,-.10f},{{0,1150,900},4100,0,.10f,-.05f});
        shoot(FLOOR+1.05f,ALL,{{0,1500,300},6400,0,-.08f,-.22f,{0,1500,0}},{{0,1700,300},4300,0,-.10f,-.16f,{0,2300,0}});
        june.place(ALPHA-.31f,{-900,0,520},.35f);june.feel(ALPHA-.3f,.6f);
        june.at(ALPHA-.35f).arms(DOWN).face(SMUG).head(0,.05f,0).look({0,1400,-100}).over(.1f);
        june.at(ALPHA-.05f).arms(with(STOPIT,SPRAY)).face(SHOCK).spine(-.08f,0,0,.2f).head(-.08f,.1f,0).over(.2f,.12f);
        for(auto* p:{&okafor,&ada})p->feel(ALPHA,.7f);
        okafor.at(NARROW-.2f).left(TINY).right(DOWN).face(SLY).spine(.05f).head(.05f,.05f,-.08f).look(HOUSE).over(.1f);
        ada.at(NARROW-.2f).arms(TINY).face(SLY).spine(.05f).head(.05f,0,.08f).look(HOUSE).over(.1f);
        okafor.at(TWENTY-.2f).left(CHESTED).right(ALOFT).face(BEAM).spine(-.03f,0,0,.2f).head(-.05f).over(.1f);
        ada.at(TWENTY-.2f).arms(VEE).face(BEAM).spine(-.03f).head(-.05f).over(.1f);
        june.place(LIFE-.15f,{0,0,620},0);
        june.at(LIFE-.25f).left(HIP).right(PRESENT).face(DELIGHT).spine(0,0,0,.2f).head(0,-.05f,.05f).look(HOUSE).over(.1f);
        june.at(t0("folks",LIFE)-.1f).arms(OFFER).face(DELIGHT).head(0,.05f,-.05f).over(.4f);
        june.at(mind-.05f).left(WAG).right(HIP).face(EARNEST).spine(.04f).head(.03f,0,.04f).over(.4f);
        june.at(more-.15f).arms(WELCOME).face(BEAM).spine(-.05f,0,0,.3f).head(-.10f).look({0,2400,3000}).over(.5f);
        // They all step on to it, and it comes up under them.
        const V line[4]={{-330,0,980},{560,0,900},{-1230,0,900},{1290,0,960}};const float yaw[4]={0,-.05f,.08f,-.08f};int i=0;
        for(auto* p:company()){
            p->place(FLOOR-1.16f,line[i],yaw[i]);p->feel(FLOOR-1.2f,.4f);
            p->rides.push_back({FLOOR-.12f,FINAL-.17f,[this,o=line[i]](float t){return o+Y*rise(t);},yaw[i]});
            p->at(FLOOR-1.25f).arms(DOWN).face(DELIGHT).spine(0).head(.10f).look({line[i].x*.7f,150,1300}).over(.1f);
            p->at(FLOOR-.05f).arms(with(BESIDE,OPEN)).face(p==&felix?SHOCK:BEAM).head(.12f).over(.3f,.08f);
            p->at(FLOOR+.95f).arms(p==&felix?DOWN:WELCOME).face(p==&felix?SHOCK:DELIGHT).spine(-.08f,0,0,.25f).head(-.24f).look({line[i].x*.6f,5200,2600}).over(.8f,.0f);
            i++;
        }
    }

    // ================================================================ the last chorus, on that floor
    void last(){
        const float c=FINAL,doThat=t0("do that!",c),again=t0("could a",c+1),ding=t0("ding",c),law=t0("if the laws",c),phys=t0("physics",c),smart_=t0("smart",c),could=t0("could it",c),yes_=t0("yes!",c),would_=t0("would it",c),dont=t0("don't",c);
        const float up=240;const V L[4]={{-330,up,980},{560,up,900},{-1230,up,900},{1290,up,960}};
        shoot(c-.16f,ALL,{{0,1300,700},4600,0,.06f,.05f},{{0,1400,700},3500,0,.06f,.05f});
        shoot(again-.10f,ALL,{{0,1650,300},7600,0,-.02f,.05f},{{0,2100,300},4300,0,-.02f,.05f});
        shoot(ding-.10f,ALL,{{1290,1360,900},2600,-.12f,.02f,.03f},{{930,1230,900},1650,-.12f,.02f,.03f});
        shoot(law-.05f,ALL,{{0,1620,800},4100,.04f,.01f,.05f},{{0,1700,800},3750,.14f,-.03f,.05f});
        shoot(t0("enough",c)-.10f,ALL,{{0,1130,900},4300,-.06f,.04f,.05f},{{0,1300,900},3450,-.10f,.05f,.05f});
        shoot(could-.12f,ALL,{{-385,1420,980},2960,.06f,.0f,.05f},{{-330,1450,980},1100,.10f,.0f,.05f});
        shoot(would_+.50f,ALL,{{0,1640,300},6700,0,.05f,.08f},{{0,2300,300},4500,0,.0f,.10f});
        // Side by side: the arm next to a neighbour goes straight up, or stays low; only the two at the ends open one wide.
        const Arms UP[4]={{HIGH,HIGH},{VEE,HIGH},{HIGH,VEE},{VEE,HIGH}},OUT[4]={{OFFER,OFFER},{OFFER,OFFER},{OFFER,WELCOME},{WELCOME,OFFER}},CHEER[4]={{HIGH,HIGH},{HIP,HIGH},{HIGH,HIP},{HIGH,HIP}};
        int i=0;
        for(auto* p:company()){
            float s=i==0||i==2?1:-1;
            p->place(c-.17f,L[i],i==1?-.05f:0);p->feel(c-.2f,p==&felix?.5f:1);
            p->at(c-.25f).arms(HIP).face(p==&felix?WORRY:BEAM).spine(-.02f,0,0,.25f).head(-.03f,0,.05f*s).look(HOUSE).over(.1f);
            p->at(t0("superintelligence",c)).left(s>0?PRESENT:HIP).right(s>0?HIP:PRESENT).over(.45f,.06f);
            p->at(doThat-.15f).arms(with(AHEAD,POINT)).face(p==&felix?ARCH:BEAM).over(.25f,.1f);
            p->at(again).left(s>0?HIP:PRESENT).right(s>0?PRESENT:HIP).face(p==&felix?HOPE:DELIGHT).over(.45f,.06f);
            p->at(t0("do that",again)-.1f).arms(OUT[i]).face(BEAM).spine(-.05f,0,0,.3f).head(-.06f).over(.4f,.08f);
            p->at(ding-.2f).arms(UP[i]).face(BEAM).over(.25f,.12f);
            p->at(law).arms(HIP).face(p==&felix?EARNEST:SLY).spine(0).head(.02f,.0f,.06f*s).over(.4f);
            p->at(phys-.12f).left(ALOFT).right(HIP).face(DELIGHT).head(-.06f,.08f,0).over(.35f,.06f);
            p->at(smart_-.12f).left(HIP).right(ALOFT).head(-.06f,-.08f,0).over(.35f,.06f);
            p->at(t0("to try",c)-.1f).arms(OUT[i]).face(BEAM).head(-.08f).over(.45f,.08f);
            p->at(could-.1f).arms(OFFER).face(HOPE).spine(.05f).head(.03f,0,.05f*s).over(.3f);
            p->at(yes_-.08f).arms(CHEER[i]).face(BEAM).spine(-.06f,0,0,.35f).head(-.08f).over(.22f,.12f);
            p->at(would_-.1f).arms(OUT[i]).face(ARCH).spine(0).head(0,0,-.08f*s).over(.28f);
            p->at(dont-.15f).left(s>0?HUSHED:HIP).right(s>0?HIP:HUSHED).face(SLY).spine(.05f).head(.04f,0,.08f*s).over(.3f);
            p->at(t0("ask",dont)-.05f).arms(OUT[i]).face(DELIGHT).spine(-.04f,0,0,.25f).head(-.05f).over(.45f,.06f);
            p->at(t0("why!",dont)-.05f).left(i==0?ALOFT:s>0?HIP:VEE).right(i==0?ALOFT:s>0?VEE:HIP).face(BEAM).spine(-.06f,0,0,.35f).head(-.10f).over(.45f,.10f);
            i++;
        }
    }

    // ================================================================ good night
    void signoff(){
        const V spot{0,240,1000};const float next=t0("next week"),when=t0("when our"),all=t0("all of");
        const Frame f=Frame{PODIUM}.turn(Y,PODIUM_YAW);
        shoot(REMEMBER-.10f,J,{{0,1560,1000},1700,0,.0f,.06f},{{0,1500,1000},1150,0,.0f,.06f});
        shoot(EVERY-.10f,J,{{0,700,1100},4700,0,.06f,.10f},{{0,1000,1100},4300,0,.06f,.06f});
        shoot(IMAGINE-.16f,J,{{0,1650,-600},6200,0,.02f,-.10f},{{0,1650,-600},3700,0,.02f,-.10f});
        shoot(JOIN-.12f,J,{{0,1560,1000},1450,.06f,.0f,.05f},{{0,1500,1000},1050,.06f,.0f,.05f});
        shoot(when-.10f,A,{{f.at({0,0,0}).x,700,f.at({0,0,0}).z},1700,PODIUM_YAW+.06f,.02f,.05f},{{f.at({0,0,0}).x,740,f.at({0,0,0}).z},1250,PODIUM_YAW+.06f,.02f,.04f});
        shoot(HUMANITY+1.35f,A,{{1250,1500,-100},5200,-.16f,.02f,-.10f},{{1750,1500,-100},2700,-.16f,.02f,-.10f});
        june.place(REMEMBER-.11f,spot,0);june.feel(REMEMBER-.1f,.10f);
        june.at(REMEMBER-.2f).arms(CLASP).face(TENDER).spine(0).head(.02f,0,.05f).look(HOUSE).over(.1f);
        june.at(EVERY-.05f).left(PRESENT).right(DOWN).face(EARNEST).head(.05f,.05f,0).look({200,200,1500}).over(.8f,0);
        june.at(t0("already",EVERY)-.1f).left(OFFER).face(EARNEST).head(0,0,.04f).look(HOUSE).over(.7f,0);
        june.at(IMAGINE-.25f).arms(DOWN).face(EARNEST).spine(0,0,.12f).head(-.04f,.55f,0).look({900,1500,-3000}).over(.12f,0);
        june.at(JOIN-.2f).arms(CLASP).face(DELIGHT).spine(0).head(0,0,.06f).look(HOUSE).over(.1f);
        june.at(next).left(PRESENT).right(DOWN).face(DELIGHT).head(0,.12f,.06f).over(.5f,.02f);
        june.at(t0("week",next)+.35f).face(EARNEST).head(.03f,.05f,0).over(.7f,0);
        // The new contestant can only just see over the podium.
        ada.place(when-.11f,f.at({0,60,-300}),PODIUM_YAW);ada.feel(when-.1f,0);
        ada.at(when-.2f).arms(DOWN).face(CALM).spine(0).head(0,.05f,0).look({200,1300,4000}).over(.1f);
        ada.at(all).face(HOPE).head(-.04f,.0f,.05f).over(.7f,0);
        ada.at(HUMANITY+.9f).face(EARNEST).head(-.06f,.25f,0).look({300,2400,1500}).over(.8f,0);
        ada.at(HUMANITY+2.6f).face(WORRY).head(.0f,-.10f,.0f).look({600,900,5000}).over(.9f,0);
        ada.at(HUMANITY+4.6f).face(WORRY).head(-.02f,.05f,.04f).look(HOUSE).over(.9f,0);
    }

    // ================================================================ light
    void lamps(){
        const V off{};
        State on{0,.3f,{1.08f,.95f,.79f},{.46f,.46f,.43f},{1.15f,.78f,.48f},{.34f,.56f,.70f},{.115f,.115f,.125f},.0000012f,.30f};
        State before=on;before.key={.10f,.10f,.11f};before.cloth={.05f,.07f,.08f};before.right=off;before.left={.10f,.18f,.24f};before.sky={.035f,.040f,.048f};before.haze=.0000040f;
        cue(before,-1,.1f);cue(on,SHOWTIME-.08f,.30f);
        State spooky=on;spooky.key={.45f,.55f,.50f};spooky.cloth={.10f,.20f,.18f};spooky.left={.5f,1.6f,.8f};spooky.sky={.07f,.09f,.08f};
        cue(spooky,SCARY-.45f,.12f);cue(on,ALWAYS-1.63f,.06f);
        State focus=on;focus.key={.98f,.86f,.72f};focus.cloth={.27f,.29f,.29f};focus.sky={.095f,.095f,.105f};
        cue(focus,PHONE-.5f,.5f);cue(on,TOO-.13f,.05f);cue(focus,SMALLEST-.4f,.4f);cue(on,OOH2-.12f,.05f);
        State flash=on;flash.cloth={.95f,.72f,.40f};cue(flash,BONUS-.05f,.06f);cue(focus,TREE-.5f,.5f);
        State wrong=focus;wrong.key={.98f,.70f,.60f};wrong.cloth={.55f,.18f,.14f};cue(wrong,SOIL+.22f,.05f);cue(focus,SUN-.08f,.05f);cue(wrong,SUN+.22f,.05f);cue(focus,AIR-.12f,.05f);
        State noon=focus;noon.key={1.20f,.98f,.70f};noon.cloth={.50f,.44f,.28f};cue(noon,SPINS+1.4f,.8f);
        State night_=on;night_.key={.95f,.92f,.90f};night_.cloth={.018f,.03f,.045f};night_.right=off;night_.left={.16f,.26f,.46f};night_.sky={.050f,.054f,.070f};night_.haze=.0000060f;night_.spill=.02f;
        cue(night_,BACK-1.0f,.7f);
        State burst=on;burst.key={1.12f,1.00f,.86f};burst.cloth={.62f,.62f,.58f};cue(burst,ALPHA-.03f,.10f);
        State stars=on;stars.key={1.12f,.97f,.80f};stars.cloth={.16f,.22f,.32f};stars.left={.42f,.62f,1.2f};stars.right={1.3f,.78f,.42f};stars.sky={.090f,.094f,.130f};stars.haze=.0000022f;
        cue(on,LIFE-.15f,.1f);cue(stars,FLOOR-.05f,1.6f);
        State close=night_;close.key={1.05f,.98f,.90f};close.haze=.0000040f;cue(close,REMEMBER-.1f,1.3f);
        State end=close;end.key={.80f,.80f,.86f};end.left={.12f,.20f,.38f};cue(end,JOIN+1.5f,.3f);
        State out=end;out.key=off;out.left=off;out.sky={.004f,.004f,.006f};out.haze=0;cue(out,HUMANITY+5.2f,.9f);
    }
    Light light(float t,const Lens& lens)override{
        Rig r;State s=state(t);int i=shot(t);const View& v=view(i);
        V c=lens.target;
        float span=std::clamp((aspect>1?v.width:v.width*1.5f)*.80f,1700.f,5200.f);
        const float night_=1-ss(.05f,.27f,s.spill);  // 0: the studio is lit, 1: only her follow spot; the two sets of lamps cross-fade
        V at=june.mark(t).at;
        if(t<SHOWTIME-.05f){
            r.follow({-3300,3900,4200},okafor.mark(t).at+Y*1150,520,V{1.5f,1.30f,1.08f}*ss(.55f,1.25f,t),.7f,.04f,1900);
        }else{
            if(t>t0("when our")-.12f)at=ada.mark(t).at-V{0,240,0};
            const float day=1-night_,high=REMEMBER>t+.2f?0:1-ss(JOIN+1.3f,JOIN+1.9f,t);
            // The big lamp: over the whole stage by day, closed down to a follow spot at night.
            r.follow(mix(V{-1900,4600,6600},V{at.x-900,5000,5600},night_),mix(V{c.x*.7f,1000,c.z*.4f+100},at+Y*(900+250*high),night_),mix(3400.f,t>t0("when our")-.12f?560.f:760.f,night_),
                s.key*mix(1.f,1.35f,night_),.8f*night_,mix(s.spill,.03f,night_),mix(span,2400.f,night_));
            // The Hostess's own lamp, and one for the exhibit.
            if(t<SHOWTIME+.45f)r.spot({-3300,3900,4200},okafor.mark(t).at+Y*1150,4.4f,.8f,V{1.5f,1.30f,1.08f}*(1-ss(SHOWTIME-.05f,SHOWTIME+.40f,t)),0,.04f,.25f); // his spotlight goes as the stage comes up
            if(t>PLEASE&&day>0)r.spot({at.x+500,4300,5400},at+Y*980,9.f,4.f,V{.34f,.30f,.25f}*day,0,.10f,.35f);
            if(shown(t)&&t<BACK&&day>0)r.spot({700,3700,2600},{0,800,-230},22,8,V{.62f,.56f,.47f}*(facing(t)*day),0,.10f,.35f);
            if(night_>0){
                r.spot({at.x+900,2500,6500},at+Y*1000,12,8,s.key*(.20f*night_),0,0,.55f,.3f);
                if(t>PREDICT-.4f&&t<ALPHA)r.spot({300,4200,3000},{0,1500,-60},15,5,V{1.5f,1.42f,1.25f}*ss(PREDICT-.3f,PREDICT+.4f,t),0,.35f,.4f);
                const float leaving=1-ss(JOIN-.2f,JOIN+.7f,t);
                if(t>EVERY-.5f&&leaving>0)r.spot({0,1500,3800},{0,150,1300},34,12,V{.45f,.40f,.34f}*(ss(EVERY-.5f,EVERY+.3f,t)*leaving),0,0,.5f);
                if(t>IMAGINE-1.f&&leaving>0)r.spot({0,5200,2600},{0,300,-2600},34,14,V{.62f,.66f,.86f}*(ss(IMAGINE-.9f,IMAGINE+.5f,t)*leaving),0,.25f,.3f);
            }
        }
        if(t>PHONE&&t<Q2-.4f&&shown(t)){float k=ss(FILM-.1f,FILM+.2f,t)*(.25f+work(t));r.spot(led(t)+V{0,0,90},led(t)+V{160,-60,600},80,10,V{2.2f,.34f,.14f}*k,330,0,.4f,.5f);}
        auto lit=[](V q){return q.x+q.y+q.z>.004f;};
        if(lit(s.cloth))r.spot({0,2500,1700},{0,1900,-2400},66,20,s.cloth*.85f,0,0,.6f,.05f);
        if(lit(s.right))r.spot({3400,3700,-1200},{100,1000,300},28,16,s.right,4200,.25f,.2f);
        if(lit(s.left))r.spot({-3400,3700,-1200},{-100,1000,300},28,16,s.left,4200,.25f,.2f);
        r.light.skyRGB=s.sky;r.light.rimRGB=V{.10f,.09f,.09f}+V{.30f,.27f,.24f}*sat(s.key.x)*mix(1.f,.35f,night_);
        r.air(s.haze,t);
        return r.light;
    }

    // ================================================================ the frame
    int cast()const override{return 9;}
    void build(Mesh& g,int part_,float t)override{
        const Shot& s=shots[shot(t)];const View& v=view(shot(t));
        const float w=aspect>1?v.width:v.width*1.78f;
        if(part_==0){
            if(!(s.cast&J))return;
            const bool expert=t>PREDICT-.16f&&t<ALPHA-.31f;
            Outfit wear=HOSTESS;if(expert)wear.specs=Specs::BROWLINE;
            Moment m;m.ground=june.mark(t).at.y;
            dressed(g,june,wear,t,m,[&](Mesh& q,const Pose& p){
                // The card waits behind her hip, hanging from her fingers with its back out, and is flicked up on the word.
                for(float c:{CH1,CH2}){const float w0=t0("could it",c)-.111f,w1=t0("don't",c)+1.0f,up=t0("would it",c)-.16f;if(t<w0||t>w1)continue;
                    const float k=ss(up,up+.24f,t),flip=pi*(1-k);const Frame h=held(p,1,Z,0);const V reach=p.bone[WRIST_R].z;
                    Frame f;f.y=unit(mix(unit(reach),h.y,k));V face=V{sinf(flip),0,cosf(flip)};f.x=unit(cross(f.y,face));f.z=cross(f.x,f.y);f.o=h.o-f.y*40;
                    art.flat(q,art.would,f,.50f,8);}
                if(t>BACK-1.0f&&t<PREDICT-.16f){ // the paper hangs at her side until she lifts it to be read
                    const float k=ss(BACK-.38f,BACK-.02f,t);Frame h=held(p,1,Z,0),f;
                    f.y=unit(mix(Y,h.y,k));f.x=unit(cross(f.y,Z));f.z=cross(f.x,f.y);f.o=h.o-f.y*mix(480.f,110.f,k)-f.x*(150*(1-k));
                    art.flat(q,art.news,f,.50f,3);
                }
            });
        }else if(part_==1){
            if(!(s.cast&F))return;
            Outfit wear=SKEPTIC;if(t>PREDICT-.16f&&t<ALPHA-.31f)wear.specs=Specs::NONE;
            Moment m;m.ground=felix.mark(t).at.y;dressed(g,felix,wear,t,m);
        }else if(part_==2){if(s.cast&O)dressed(g,okafor,ANNOUNCER,t);}
        else if(part_==3){
            if(!(s.cast&A))return;
            Outfit wear=STAGEHAND;if(t>t0("when our")-.2f)wear.cut=Outfit::CREW;
            dressed(g,ada,wear,t,Moment{},[&](Mesh& q,const Pose& p){
                Frame l=held(p,0,Z,30),r=held(p,1,Z,30);Frame mid;mid.o=(l.o+r.o)*.5f+Y*10;
                for(V o:{V{OOH1,CH2-.18f,0},V{OOH2,BONUS-.05f,0}})if(t>o.x-.12f&&t<o.y)art.flat(q,art.cueOoh,mid*Frame{{0,-120,30}},.72f,6);
            });
        }
        else if(part_==4){stage(g);if(t<IMAGINE-.17f||t>JOIN-.13f)wall(g,t);if(t>FLOOR&&t<REMEMBER-.11f)sky(g,t);}
        else if(part_==5){if(t<IMAGINE-.17f||t>JOIN-.13f){sign(g,t);signs(g,t);}else shrouds(g,t);}
        else if(part_==6){
            if(t>IMAGINE-.17f&&t<JOIN-.13f)return;
            revolve(g,t);
            if(shown(t)){
                if(t>PHONE-1&&t<Q2)lightExhibit(g,t);
                else if(t>RIP-1&&t<Q3-4)computerExhibit(g,t);
                else if(t>SMALLEST-1&&t<BONUS)factoryExhibit(g,t);
                else if(t>TREE-1&&t<BACK-.3f)treeExhibit(g,t);
            }
            if(t>PREDICT-.4f&&t<LIFE-.15f)chain(g,t);
            if(t>ALPHA-.31f&&t<LIFE-.15f)littleBox(g,t);
            if(t>NARROW-.11f&&t<FLOOR-1.16f)shapes(g,t);
            if(t>COPYING-.1f&&t<OUTSIDE+.6f)bigFactory(g,t);
        }
        else if(part_==7){
            if(t<IMAGINE-.17f||t>JOIN-.13f){podium(g,t);corner(g,t);if(w>4000||v.pitch<0)grid(g,t);}
            bricks(g,t);conditions(g,t);
            lowered(g,art.super,{-1120,830,160},.98f,SUPER-.42f,t0("stuff")+.35f,t,.08f);
            lowered(g,art.rule,{650,830,500},.98f,17.36f,19.0f,t,-.06f);
        }
        else if(w>5400){
            const bool high=v.pitch<-.05f;
            if(!high){house(g,t);camera(g,Frame{{-2900,PIT,3300}}.turn(Y,pi-.42f),t,sinf(t*.7f)>0);camera(g,Frame{{3000,PIT,3150}}.turn(Y,pi+.46f),t,sinf(t*.7f)<=0);}
        }
    }
    // "If the laws of physics let it, and it's smart enough": two lamps come down over her head and light on their words.
    void conditions(Mesh& g,float t)const{
        for(float c:{CH1,CH2,FINAL}){
            const float law=t0("if the laws",c),phys=t0("physics",c),smart_=t0("smart",c),could=t0("could it",c);
            if(t<law-.06f||t>could-.11f)continue;
            const float x0=c==CH1?120.f:c==CH2?-120.f:0.f,y=c==FINAL?1950:1690,z=c==FINAL?700:420;
            float in=enter(t,law-.05f,.45f,.12f);
            art.glow(g,art.physics,Frame{{x0+560,y+(1-in)*1500,z}}.turn(Z,-.02f),1.30f,.12f+1.0f*ss(phys-.03f,phys+.05f,t),60);
            art.glow(g,art.smart,Frame{{x0-560,y+(1-in)*1500,z}}.turn(Z,.02f),1.30f,.12f+1.0f*ss(smart_-.03f,smart_+.05f,t),60);
            for(float e:{-1.f,1.f})for(float k:{-400.f,400.f})g.rod({x0+e*560+k,y+220+(1-in)*1500,z},{x0+e*560+k,5200,z},4,Paint(0x1b1a20),6);
        }
    }
};
} // namespace jf::numbers
