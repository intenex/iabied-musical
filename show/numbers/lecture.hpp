#pragma once
// No. 04, Go Hard: its opening and its closing, the book's parable of the Professor and the Student, as a science lecture
// in 1962. June is the Professor, whose machine of copper and sand plays chess without, she says, wanting to. Felix is the
// Student, who isn't buying it. In between, the song is drawn by the page; this show is empty there.
// lecture-art.hpp: every drawing and word. lecture-sets.hpp: the hall, the machine, the game. This file: the playing, the
// lens and the light. Cues hang on sung and spoken words, never on bare seconds.
#include "lecture-sets.hpp"
#include "staged.hpp"

namespace jf::numbers {
const Arm TABLED{{.16f,-.52f,.70f},{-.12f,-.42f,.90f},{.20f,.88f,.42f},{.72f,-.60f,-.10f},FLAT};       // a palm laid on a table top
const Arm FANNED{{.16f,-.10f,.46f},{-.42f,.62f,.62f},{.62f,.20f,.70f},{.72f,-.68f,0},GRIP};             // something light held up by the face
const Arm PEERING{{-.13f,.08f,.30f},{-.45f,.10f,.88f},{.88f,.05f,.45f},{.72f,-.68f,.05f},GRIP};         // a glass at the eye
const Arm READY{{.10f,-.36f,.54f},{-.40f,.16f,.90f},{.90f,.06f,.40f},{.66f,-.72f,-.10f},GRIP};          // the same glass, held in front

struct Lecture:LectureSets,Staged {
    enum {J=1,F=2};
    Part june{JUNE,S,S.voice("spoken"),1.f},felix{FELIX,S,S.voice("spoken"),2.7f};
    const V HOUSE{0,1450,7000},PROF{-930,0,-230},STUD{1745,0,-250},JAR=DOME+V{0,520,0},BOARD=TABLE+V{0,40,0};
    static constexpr float SEEN=.12f;                                            // a picture cuts this long before the word it is for

    Lecture(){
        white=art.blank_();
        june.place(-1,PROF,.10f);felix.place(-1,STUD,-.62f);
        // One voice speaks for both: each opens a mouth only for their own lines.
        const float quiet=-1,talk=float(S.voice("spoken"));june.singing={P{0,talk},P{NAH-1,quiet},P{LAST-1,talk},P{AIGHT-1,quiet}};
        felix.singing={P{0,quiet},P{NAH-1,talk},P{SONG,quiet},P{AIGHT-1,talk}};
        opening();closing();
        lamps();settle();length=S.duration;
        for(auto* p:{&june,&felix})p->settleCuts(cutting());
    }
    V face(const Part& p,float t)const{return p.mark(t).at+V{0,p.role==JUNE?1290.f:1360.f,60};}

    // ================================================================ "Behold!"
    void opening(){
        shoot(0,J,{{0,1800,0},7700,0,.02f,.05f},{{0,1650,0},3350,0,.02f,.05f});
        shoot(BEHOLD-SEEN,J,{{-150,1200,-400},3350,-.05f,.03f,.05f},{{-190,1260,-400},2150,-.05f,.03f,.05f});
        shoot(BEHOLD+1.02f,0,{{110,1430,-580},2500,.06f,.02f,.06f},{{110,1450,-580},1500,.06f,.02f,.06f});
        shoot(MACHINE-SEEN,J,{{-700,1190,-230},1900,-.10f,.02f,.05f},{{-800,1180,-230},1120,-.10f,.02f,.05f});
        shoot(SOLVES-.22f,0,{{1000,905,-330},1120,.10f,.46f,.05f},{{1080,905,-330},980,.14f,.44f,.05f});
        shoot(WITHOUT-SEEN,J,{{-640,1210,-300},1560,.06f,.02f,.05f},{{-640,1190,-300},1000,.06f,.02f,.05f});
        shoot(NAH-.42f,F,{{1610,1200,-250},1650,.10f,.02f,.05f},{{1660,1190,-250},1040,.10f,.02f,.05f});
        shoot(WATCH-SEEN,F,{{1120,820,-250},1390,-.06f,.40f,.04f},{{1120,820,-250},1080,-.10f,.42f,.04f});
        shoot(POPS-.25f,J,{{-640,1210,-300},1500,.06f,.02f,.05f},{{-640,1190,-300},980,.06f,.02f,.05f});

        june.feel(0,.10f);felix.feel(0,.10f);
        june.at(-1).left(CLASP).right(CLASP).face(SMUG).look(HOUSE).head(-.06f).over(.1f);
        june.at(OPENS+.75f).left(OFFER).right(HIP).face(DELIGHT).head(-.04f,.05f,0).over(.7f);
        // One arm up like a conjuror's: the sheet goes with it.
        june.at(BEHOLD-.75f).left(CUP).look(JAR).head(-.04f,.35f,0).over(.5f);
        june.at(BEHOLD-.12f).left(ALOFT).right(HIP).face(BEAM).spine(-.05f,0,.12f,.4f).head(-.16f,.30f,0).look(JAR+Y*700).over(.34f,.10f);
        june.at(BEHOLD+.75f).left(PRESENT).look(HOUSE).head(-.05f,.05f,.03f).over(.6f);
        // "A machine that solves problems": a lesson, on her fingers.
        june.at(MACHINE-.3f).left(PRESENT).right(DOWN).face(SMUG).look(HOUSE).head(-.05f,.04f,-.03f).spine(-.02f,0,.08f,.2f).over(.1f);
        june.at(t0("that",MACHINE)).right(WAG).left(PRESENT).face(DELIGHT).head(.02f,-.06f,.04f).over(.45f);
        // "Without wanting": the needle jumps; she keeps smiling and puts a plaster on it.
        june.at(WITHOUT-.3f).left(OFFER).right(CLASP).face(SMUG).look(HOUSE).head(-.05f,0,.03f).spine(0,0,.04f,.2f).over(.1f);
        june.at(WANTING+.10f).face(SHOCK).look(METER+Z*20).head(.02f,.42f,0).over(.22f);
        june.at(ANYTHING-.02f).face(WORRY).look(HOUSE).head(-.02f,.04f,.06f).over(.28f);
        june.at(ALL+.32f).face(DELIGHT).look(HOUSE).head(-.06f,0,-.05f).spine(-.02f,0,0,.3f).over(.4f);
        const V plaster=dial(0,150)+Z*34;
        june.holds.push_back({0,ANYTHING-.05f,ALL+.40f,[=,this](float t){float u=ss(TAPED-.24f,TAPED,t);V o=plaster+V{-10,30,120}*(1-u)+Z*8*sinf(t*30)*ss(TAPED,TAPED+.1f,t)*0;return Frame::look(o-unit(V{.62f,.18f,-.76f})*165,V{.62f,.18f,-.76f},V{-.55f,.60f,.30f});},FLAT,.34f});
        june.at(ALL+.40f).left(CLASP).right(CLASP).over(.5f);

        // "Nah." He leans on the table and slides the knight out.
        felix.at(-1).arms(FOLD).face(SLY).look(face(june,0)).head(.02f,.12f,.10f).over(.1f);
        felix.at(NAH-.6f).left(FOLD).right(FOLD).face(SLY).look(HOUSE).head(.03f,.55f,.08f).over(.1f);
        felix.at(NAH-.02f).face(ARCH).head(.02f,.20f,.02f).over(.26f);felix.at(NAH+.20f).head(.02f,.72f,.05f).over(.26f);felix.at(NAH+.44f).head(.05f,.40f,.10f).look(BOARD).over(.3f);
        felix.at(WATCH-.42f).left(DOWN).right(OFFER).face(SLY).look(BOARD).head(.20f,.05f,.04f).spine(.24f,0,0).over(.1f);
        felix.holds.push_back({1,WATCH-SEEN,SLID+.10f,[=,this](float t){V o=man(KNIGHT,t)+Y*104;V z=unit(V{-.62f,-.72f,.10f});return Frame::look(o-z*150+Y*30,z,V{-.60f,.72f,.20f});},PINCH,.001f,.34f});
        felix.at(SLID+.12f).right(OFFER).spine(.16f).look(BOARD).over(.35f); // "it": there you are
        felix.at(IT+.75f).arms(FOLD).spine(.04f).over(.55f);

        // The needle pushes at its tape.
        june.at(POPS-.4f).arms(CLASP).face(SHOCK).look(BOARD).head(.02f,.50f,0).spine(.03f).over(.1f);
        june.at(POPS+.08f).look(METER+Z*20).head(.05f,.40f,.04f).face(WORRY).over(.26f);
        june.at(POPS+.52f).look(HOUSE).face(DELIGHT).head(-.04f,.02f,-.05f).left(CLASP).over(.32f);
    }

    // ================================================================ "I assure you…"
    void closing(){
        shoot(SONG+.1f,0,{{0,1500,4000},1000},{{0,1500,4000},1000});               // the song: nothing here
        shoot(LAST-.3f,J,{{-190,1030,-300},2950,.03f,.03f,.05f},{{-250,1130,-300},1700,.03f,.02f,.05f});
        shoot(THERE-.36f,J,{{-20,1350,-450},2460,.05f,.02f,.04f},{{-250,1440,-450},1960,.05f,.02f,.05f});
        shoot(MERELY-SEEN,J|F,{{690,1060,-500},4500,.05f,.10f,.04f},{{720,1290,-500},3420,.05f,.10f,.04f});
        shoot(HACKED-SEEN,0,{{0,720,60},3650,0,.03f,.05f},{{0,960,60},2050,0,.02f,.05f});
        shoot(STRAIGHTENS,J|F,{{360,1160,-250},3500,.02f,.02f,.05f},{{400,1200,-250},3000,.02f,.02f,.05f});
        shoot(AND-SEEN,J|F,{{0,1560,-200},5000,0,.02f,.05f},{{0,2050,-200},3000,0,.02f,.05f});
        shoot(LAUGH,J,{{-900,1190,-200},1500,.05f,.02f,.05f},{{-920,1180,-200},960,.05f,.02f,.05f});
        shoot(AIGHT-.34f,F,{{1700,1210,-250},1420,.08f,.02f,.05f},{{1730,1200,-250},940,.08f,.02f,.05f});
        shoot(SPRINGS-.26f,0,{{-400,1200,-470},1000,.05f,.02f,.06f},{{-410,1200,-470},700,.05f,.02f,.06f});
        shoot(CURTAIN_,J|F,{{0,1800,0},7700,0,.02f,.04f},{{0,1650,0},3350,0,.02f,.04f});

        june.place(LAST-.4f,{-870,0,-60},.22f);felix.place(LAST-.4f,STUD,-.50f);
        june.at(LAST-.5f).left(HEART).right(READY).face(SMUG).look(HOUSE).head(-.05f,0,.03f).spine(0,0,.05f,.2f).over(.1f);
        june.at(ASSURE+.05f).left(STOPIT).right(READY).face(SMUG).head(-.05f,.03f,-.05f).over(.45f);
        // Behind her the lightning lets itself out.
        june.place(THERE-.38f,{-985,0,-640},.92f);
        june.at(THERE-.5f).left(CUP).right(PEERING).face(EARNEST).look(METER).head(.06f,.10f,0).spine(.16f,0,.06f).over(.1f);
        june.at(NOWANT-.05f).face(DELIGHT).look(METER-Y*60).head(.10f,.12f,.05f).spine(.20f,0,.06f).over(.4f);
        june.at(S.end("in there",NOWANT)-.1f).face(SMUG).look(HOUSE).head(-.04f,-.50f,-.04f).spine(.04f,-.12f,0).over(.5f);
        // "It merely escaped."
        june.place(MERELY-.14f,{-560,0,-140},.30f);
        june.at(MERELY-.3f).left(CLASP).right(READY).face(SMUG).look(HOUSE).head(-.04f).spine(0).over(.1f);
        june.at(ESCAPED-.02f).left(PRESENT).face(WORRY).look(DOOR+Y*1200).head(-.02f,.5f,0).over(.4f);
        felix.at(LAST-.5f).arms(FOLD).face(ARCH).look(face(june,LAST)).head(.03f,.05f,.06f).spine(0).over(.1f);
        felix.at(MERELY-.3f).arms(FOLD).face(ARCH).look({900,100,200}).head(.10f,.2f,0).over(.1f);
        felix.at(ESCAPED).look(DOOR+Y*700).head(.02f,1.0f,0).face(SHOCK).spine(0,0,.25f).over(.35f);
        // Prim again.
        june.place(STRAIGHTENS-.02f,PROF,.10f);felix.place(STRAIGHTENS-.02f,STUD,-.62f);
        june.at(STRAIGHTENS-.2f).left(CLASP).right(CLASP).face(WORRY).look(HOUSE).head(.02f,.0f,.05f).spine(.04f).over(.1f);
        june.at(STRAIGHTENS+.45f).left(HEART).right(DOWN).face(DELIGHT).head(-.07f,0,-.04f).spine(-.04f,0,0,.4f).over(.6f);
        june.at(STRAIGHTENS+1.7f).left(CLASP).right(CLASP).face(SMUG).head(-.05f,.03f,0).over(.6f);
        felix.at(STRAIGHTENS-.2f).arms(FOLD).face(ARCH).look(face(june,STRAIGHTENS)).head(.03f,-.05f,.08f).spine(0).over(.1f);
        felix.at(STRAIGHTENS+1.5f).look(HOUSE).head(.05f,.55f,.04f).over(.5f);
        // "…and started a group chat."
        june.at(AND-.3f).arms(OFFER).face(PLEAD).look(HOUSE).head(-.03f).spine(0).over(.1f);
        june.at(STARTED+.15f).arms(STOPIT).face(SHOCK).look({0,2300,-300}).head(-.22f,.25f,0).spine(-.08f).over(.4f);
        june.at(CHAT).arms(SHRUG).face(PLEAD).look(HOUSE).head(.02f,0,.08f).shoulders(18,18).over(.35f);
        felix.at(AND-.3f).left(DOWN).right(DOWN).face(ARCH).look(HOUSE).head(.02f,.4f,0).over(.1f);
        felix.at(STARTED+.2f).look({500,2400,-300}).head(-.22f,.1f,.05f).face(DELIGHT).left(HIP).over(.4f);
        // The house laughs. She fans herself.
        june.at(LAUGH-.2f).left(HEART).right(FANNED).face(WORRY).look(HOUSE).head(-.02f,.05f,.03f).shoulders(0,0).spine(-.02f,0,0,.2f).over(.1f);
        june.at(LAUGH+1.0f).face(DELIGHT).look({-300,1300,3000}).head(-.05f,.16f,-.05f).over(.5f);
        june.at(LAUGH+2.0f).face(WORRY).look(METER).head(.02f,.30f,.05f).over(.45f);
        // "Aight."
        felix.at(AIGHT-.5f).left(DOWN).right(DOWN).face(ARCH).look(HOUSE).head(.03f,.42f,.05f).spine(0).over(.1f);
        felix.at(AIGHT-.10f).arms(SHRUG).shoulders(30,30).face(SLY).head(.04f,.46f,.14f).over(.34f,.08f);
        felix.at(AIGHT+.62f).arms(DOWN).shoulders(0,0).head(.02f,.48f,.03f).over(.55f);
        june.at(CURTAIN_-.2f).arms(STOPIT).face(SHOCK).look(METER).head(0,.4f,0).over(.1f);
        felix.at(CURTAIN_-.2f).arms(FOLD).face(SLY).look(HOUSE).head(.02f,.5f,.05f).over(.1f);
    }

    // ================================================================ the lamps
    void lamps(){
        const V no{};
        State hall{0,.3f,{1.12f,.99f,.83f},{.50f,.455f,.37f},{1.0f,.72f,.46f},{.34f,.50f,.66f},{.135f,.130f,.132f},.0000012f,.30f};
        State before=hall;before.cloth=no;before.right=no;before.left=no;before.sky={.055f,.050f,.056f};before.key={1.02f,.88f,.70f};before.haze=.0000030f;before.spill=.12f;
        cue(before,-1,.1f);cue(hall,BEHOLD-.13f,.02f);
        State late=hall;late.sky={.120f,.118f,.128f};cue(late,LAST-.3f,.02f);
        State night=hall;night.key={.86f,.82f,.80f};night.cloth={.24f,.26f,.32f};night.right={.5f,.36f,.26f};night.left={.30f,.52f,.9f};night.sky={.085f,.090f,.110f};night.haze=.0000026f;
        cue(night,HACKED-.13f,.02f);cue(late,STRAIGHTENS-.01f,.02f);cue(night,AND-.13f,.02f);cue(late,LAUGH-.01f,.02f);
        State shut=before;shut.key={1.05f,.92f,.74f};shut.spill=.16f;cue(shut,CURTAIN_-.01f,.02f);
        State end=shut;end.key=no;end.sky={.002f,.002f,.003f};end.haze=0;cue(end,S.duration-.95f,.8f);
    }
    // 0 shut, 1 gathered at the sides.
    float curtain(float t)const{if(after(t))return 1-smooth(sat((t-CURTAIN_+.10f)/.72f));return smooth(sat((t-OPENS)/1.45f));}
    Light light(float t,const Lens& lens)override{
        Rig r;State s=state(t);const View& v=view(shot(t));V c=lens.target;
        const float span=std::clamp((aspect>1?v.width:v.width*1.5f)*.80f,1500.f,5200.f);
        const bool house=t<BEHOLD-.13f||t>CURTAIN_-.01f;
        if(house){ // the follow spot: on the title, then down on her
            const float down=after(t)?0:ss(OPENS+.15f,OPENS+1.1f,t);V at=mix(V{0,1750,560},PROF+Y*900,down);
            r.follow({-1100,4900,7200},at,mix(1500.f,820.f,down),s.key*mix(1.25f,1.5f,down),.8f,s.spill,4600);
            r.spot({0,-260,2300},{0,1500,400},64,24,V{1.05f,.72f,.40f}*.62f,2600,0,.5f,.35f);
        }else r.follow({-1900,4600,6200},{c.x*.7f,1000,c.z*.4f+100},3600,s.key,.0f,s.spill,span);
        auto lit=[](V q){return q.x+q.y+q.z>.004f;};
        if(lit(s.cloth))r.spot({0,3000,900},{0,1900,BACK},66,20,s.cloth,0,0,.6f,.05f);
        const float zap=(t<BEHOLD||(after(t)&&t>GONE))?0:sat(thinking(t))*(.65f+.35f*sinf(t*37)*sinf(t*23));
        r.spot(DOME+V{0,560,330},DOME+V{0,200,2400},86,4,V{.55f,1.05f,1.9f}*(1.3f*zap),620,0,.6f,.5f);
        if(after(t)&&t<THERE-.36f-.0101f)r.spot({HATCH.x+60,HATCH.y-120,-140},{HATCH.x+60,0,0},88,4,V{.55f,1.05f,1.9f}*(1.7f*slips(t)*(.7f+.3f*sinf(t*33))),620,0,.8f,.4f);
        if(after(t))r.spot({HATCH.x,HATCH.y+60,-420},{HATCH.x,HATCH.y-260,600},62,24,V{1.9f,1.15f,.5f}*sat(ajar(t))*.8f,700,.3f,.4f,.4f);
        if(t>MERELY-.13f&&t<HACKED-.13f){float h=ss(MERELY+.05f,ESCAPED+.34f,t);V p=route(h)+Y*120;r.spot(p,p-Y*100+Z*60,88,2,V{.55f,1.05f,1.9f}*(2.2f*(1-ss(ESCAPED+.4f,ESCAPED+1.1f,t))),620,0,.8f,.4f);}
        if(t>HACKED-.13f&&t<STRAIGHTENS){float z=0;for(float at:{TWO,COMPANIES})if(t>at-.05f)z=std::max(z,expf(-std::max(0.f,t-at)*3.5f));r.spot({t<COMPANIES-.05f?-700.f:700.f,2300,900},{0,1000,0},80,8,V{.55f,1.05f,1.9f}*(2.4f*z),1800,.2f,.6f,.4f);}
        if(lit(s.right))r.spot({3400,3700,-1100},{100,1000,200},28,16,s.right,4200,.2f,.2f);
        if(lit(s.left))r.spot({-3400,3700,-1100},{-100,1000,200},28,16,s.left,4200,.2f,.2f);
        r.light.skyRGB=s.sky;r.light.rimRGB=V{.42f,.38f,.33f}*sat(s.key.x*1.2f);r.air(s.haze,t);
        r.light.exposure*=lampsOut(t);return r.light;
    }

    // ================================================================ the frame
    int cast()const override{return 9;}
    bool song(float t)const{return t>SONG+.1f-.0101f&&t<LAST-.3f-.0101f;}
    void build(Mesh& g,int part_,float t)override{
        if(song(t))return;
        const Shot& s=shots[shot(t)];const bool tall=aspect<1,house=t<BEHOLD-SEEN-.0101f||t>CURTAIN_-.0101f;
        if(part_==0){
            if(!(s.cast&J))return;
            dressed(g,june,PROFESSOR,t,Moment{},[&](Mesh& q,const Pose& p){
                if(t>LAST-1&&t<HACKED-SEEN-.0101f)loupe(q,held(p,1,Z,40));
                if(t>LAUGH-.0101f&&t<AIGHT-.34f)fan(q,held(p,1,Z,20,.12f*sinf(t*tau*1.5f)),.95f);
            });
        }else if(part_==1){if(s.cast&F)dressed(g,felix,STUDENT,t,Moment{});}
        else if(part_==2){floor(g);if(house||s.wide.width>4500)portal(g);if(house)Theatre::footlights(g,1.2f);}
        else if(part_==3)back(g,t);
        else if(part_==4){cabinet(g,t);meter(g,t);}
        else if(part_==5)dome(g,t);
        else if(part_==6){game(g,t);arm(g,t);}
        else if(part_==7){if(t<BEHOLD+1.02f-.0101f)sheet(g,t);if(house){hall.velvet=rgb(0x8a121b);hall.curtain(g,t,[&](float q){return curtain(q);});Theatre::stalls(g,S.beat(t),.25f);}if(t>MERELY-SEEN-.0101f&&t<HACKED-SEEN-.0101f)streak(g,t);if(t>LAST-.4f&&t<THERE-.36f-.0101f)slip(g,t);}
        else signs(g,t,tall);
    }
    Theatre hall;
    void hang(Mesh& g,int which,V at,float mm,float in,float turn=0,float gap=300)const{ // let down on two wires
        Frame f=Frame{at+Y*((1-in)*3400)}.turn(Z,turn);art.flat(g,which,f,mm,14);const auto& q=art.pieces[which];for(int s:{-1,1})g.rod(f.at({s*gap*mm,q.h*mm*.9f,-12}),f.at({s*gap*mm,q.h*mm*.9f,-12})+Y*4000,4,Paint(0x1a1412),6);
    }
    void signs(Mesh& g,float t,bool tall)const{
        if(t<BEHOLD-SEEN-.0101f){ // the title, pinned to the curtain; the wires take it up as the curtain goes
            const float up=t>OPENS-.05f?sq((t-OPENS+.05f)/1.0f)*2600:0,a=enter(t,-.02f,.16f,.3f),b=enter(t,.55f,.18f,.3f),mm=tall?1.92f:3.3f;
            art.flat(g,art.titleTop,Frame{{0,(tall?1830.f:1800.f)+up+(1-a)*2600,690}},mm,18);
            art.flat(g,art.titleLow,Frame{{0,(tall?1400.f:1130.f)+up-(1-b)*2600,700}},mm*(tall?1.02f:1.f),18);
        }
        if(t>BEHOLD+1.02f-.0101f&&t<MACHINE-SEEN-.0101f){ // what it's made of
            const float at=BEHOLD+1.10f,mm=tall?.68f:.90f;auto slide=[&](float when){return enter(t,when,.20f,.35f);};
            const float x=tall?415:600;const V o=DOME;
            float a=slide(at),b=slide(at+.40f),c=slide(at+.80f);
            art.flat(g,art.copper,Frame{{o.x-x-(1-a)*1500,o.y+545,o.z+430}}.turn(Z,.03f),mm,12);
            art.flat(g,art.sand,Frame{{o.x+x+(1-b)*1500,o.y+90,o.z+430}}.turn(Z,-.03f),mm,12);
            art.flat(g,art.lightning,Frame{{o.x+x+(1-c)*1500,o.y+650,o.z+430}}.turn(Z,.02f),mm,12);
        }
        if(t>WATCH-SEEN-.0101f&&t<POPS-.25f){ // hung on the front edge of the table, out of the claw's way
            const float a=enter(t,SLID+.10f,.18f,.35f),b=enter(t,IT+.40f,.18f,.35f),mm=tall?.70f:.80f;V o=TABLE+V{-20,-235,345};
            art.flat(g,art.threat,Frame{o+Y*(-420*(1-a)-(tall?1500:460)*ss(IT+.26f,IT+.40f,t))}.turn(X,-.34f),mm,12);art.flat(g,art.saved,Frame{o+V{tall?-1500*(1-b):0.f,tall?0.f:-420*(1-b),14}}.turn(X,-.34f),mm,12);
        }
        if(t>THERE-.36f-.0101f&&t<MERELY-SEEN-.0101f){ // the inspection
            const float mm=tall?.62f:.82f,x=tall?345:600,a=enter(t,THERE,.20f,.35f),b=enter(t,THERE+.26f,.20f,.35f),c=enter(t,NOWANT-.02f,.20f,.35f);const V o=DOME;
            art.flat(g,art.copper,Frame{{o.x-x+(tall?-10:20),o.y+(tall?800:640)+1700*(1-a),o.z+300}}.turn(Z,.03f),mm,12);
            art.flat(g,art.sand,Frame{{o.x+(tall?265:x)+1500*(1-b),o.y+(tall?-40:165),o.z+430}}.turn(Z,-.03f),mm,12);
            art.flat(g,art.none,Frame{{o.x+(tall?-300:270),o.y+(tall?1260:690)+1500*(1-c),o.z+470}}.turn(Z,.02f),tall?.92f:1.06f,14);
        }
        if(t>MERELY-SEEN-.0101f&&t<HACKED-SEEN-.0101f)hang(g,art.escaped,{tall?760.f:1050.f,tall?2130.f:1640.f,-300},tall?1.7f:1.32f,enter(t,ESCAPED-.05f,.24f,.3f),-.03f);
        if(t>HACKED-SEEN-.0101f&&t<STRAIGHTENS-.0101f)companies(g,t,tall);
        if(t>STRAIGHTENS-.0101f&&t<AND-SEEN-.0101f)hang(g,art.receipt,{tall?380.f:470.f,tall?2150.f:1500.f,tall?100.f:-60.f},tall?2.0f:1.36f,enter(t,STRAIGHTENS+.18f,.30f,.25f),.0f,440);
        if(t>AND-SEEN-.0101f&&t<LAUGH-.0101f)chatter(g,t,tall);
        if(t>CURTAIN_-.0101f){const float a=enter(t,CURTAIN_+.62f,.20f,.35f),b=enter(t,CURTAIN_+1.02f,.24f,.2f),mm=tall?2.35f:4.1f;
            art.flat(g,art.hard,Frame{{0,(tall?1500.f:1330.f)+(1-a)*3600,700}},mm,20);art.flat(g,art.number,Frame{{0,(tall?1150.f:900.f)-(1-b)*1700,720}},tall?2.1f:2.2f,12);}
    }
};
} // namespace jf::numbers
