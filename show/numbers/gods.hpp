#pragma once
// No. 02, And Yet: the gods' game night, about 1975, somewhere above the Earth. Six gods and their champions round a table
// the size of a dance floor; the ape-god (Felix) has backed the apes. Then a chair pulls itself up to the table.
// gods-art.hpp: every drawing and word. gods-sets.hpp: the table, the pieces, the crowns, the props. This file: the playing,
// the lens and the light. Cues hang on sung words, never on bare seconds.
#include "gods-sets.hpp"
#include "staged.hpp"

namespace jf::numbers {
// Who wears what.
const Outfit APEGOD{.cut=Outfit::SUIT,.cloth=rgb(0xe0a02c),.second=rgb(0x8f1f2a),.trim=rgb(0xc9343f),.trousers=rgb(0xb07a1c),.hair={1.12f,1.08f,1.05f}};
const Outfit TIGERGOD{.cut=Outfit::FLAPPER,.cloth=rgb(0xe8742a),.second=rgb(0x1c1418),.trim=rgb(0xf0b23a),.hair={.7f,.6f,.55f}};
const Outfit SCORPIONGOD{.cut=Outfit::SUIT,.cloth=rgb(0x2c2636),.second=rgb(0xe9d23c),.trim=rgb(0x8fc83a),.trousers=rgb(0x221d2a),.hair={.22f,.20f,.22f},.specs=Specs::SHADES,.tuxedo=true};
const Outfit WHALEGOD{.cut=Outfit::SUIT,.cloth=rgb(0x2a5f9c),.second=rgb(0xdcecf0),.trim=rgb(0x7fd0f0),.trousers=rgb(0x1f4a80),.specs=Specs::HALFMOON};
const Outfit REDWOODGOD{.cut=Outfit::GOWN,.cloth=rgb(0x8a3f24),.second=rgb(0x3f7d4a),.trim=rgb(0xf0b23a),.hair={4.6f,1.9f,.95f},.hat=false};
const Outfit BACTERIAGOD{.cut=Outfit::MIDDY,.cloth=rgb(0x2fb0a4),.second=rgb(0x11605f),.trim=rgb(0xbff0dc),.trousers=rgb(0x11605f)};
const Outfit POXGOD{.cut=Outfit::MIDDY,.cloth=rgb(0xc99a30),.second=rgb(0x5e3f12),.trim=rgb(0xf4e2a8),.trousers=rgb(0x5e3f12),.hair={2.6f,1.7f,1.0f}};
const Outfit EINSTEIN{.cut=Outfit::SUIT,.cloth=rgb(0x6b655c),.second=rgb(0x8c8270),.trim=rgb(0x3a3632),.trousers=rgb(0x4a453e),.hair={5.4f,7.2f,8.8f},.whisker=Whisker::WALRUS};
// How they hold themselves.
const Arm CLAWED{{.36f,-.02f,.56f},{-.06f,.90f,.42f},{.15f,.42f,-.90f},{.82f,-.56f,0},fingers(.62f,.66f,.70f,.74f,.16f,V{.70f,-.40f,.60f},.5f)};   // claws out
const Arm GUARD{{.06f,-.06f,.56f},{-.16f,.92f,.34f},{.30f,.22f,.92f},{.72f,-.70f,.05f},FIST};                                                    // fists up, ready to box
const Arm TEMPLE{{-.02f,.40f,.30f},{-.72f,.62f,-.20f},{.40f,.40f,.82f},{.92f,-.38f,.05f},POINT};                                                   // a finger to the temple
const Arm LEANT{{.24f,-.62f,.66f},{-.05f,-.30f,.95f},{.10f,.94f,.30f},{.74f,-.55f,-.30f},FLAT};                                                    // leaning on the table
const Mood HAHA{1.f,.95f,0,0,0,.44f,.04f,.28f,0,0,.50f,0,0};                                                                                          // laughing out loud
const Arm THUMBS{{.26f,-.10f,.56f},{-.70f,.10f,.70f},{.62f,.05f,.78f},{.60f,-.80f,0},fingers(1.42f,1.46f,1.50f,1.52f,0,V{.10f,.98f,.05f},0)};         // a thumb up

struct Gods:GodsSets,Staged {
    enum {T=1,SC=2,W=4,RW=8,B=16,P_=32,AP=64,HJ=128,HF=256,HO=512,HA=1024,EI=2048,GERMS=B|P_,GODS_=T|SC|W|RW|B|P_,ALL=GODS_|AP,HUMANS=HJ|HF|HO|HA,PEOPLE=12};
    enum Where {TABLE,FIELD,ROAD,TOWN,VOID};
    Part tiger{JUNE,S,-1,1.f},scorpion{OKAFOR,S,-1,2.3f},whaleGod{OKAFOR,S,-1,4.1f},redwoodGod{JUNE,S,-1,5.7f},bacteria{ADA,S,-1,3.2f},smallpox{ADA,S,-1,6.4f},ape{FELIX,S,0,2.7f};
    Part june{JUNE,S,-1,7.1f},felix{FELIX,S,-1,8.3f},okafor{OKAFOR,S,-1,9.2f},ada{ADA,S,-1,10.6f},albert{FELIX,S,-1,11.f};
    const V HOUSE{0,1450,7500},BOARD{-900,800,200};
    static constexpr float SIGN_IRIS=9;                          // a smaller iris where a performer holds up a sign: both are sharp
    static constexpr float FRONT=1420;                           // where people dance, between the table and the house

    Gods(){
        white=art.blank_();survey();
        ape.singing={P{0,0},P{30,1},P{SNACK-.1f,-1},P{CH1-.4f,2},P{85,1},P{POWER-.05f,2},P{NEWGOD-.1f,1},P{SEATS-.05f,-1}};
        tiger.singing={P{0,-1},P{SNACK-.1f,2},P{SNACK+1.8f,-1}};scorpion.singing={P{0,-1},P{NOSTING-.1f,2},P{NOSTING+1.9f,-1}};redwoodGod.singing={P{0,-1},P{SKY-.1f,2},P{SKY+2.2f,-1}};
        bacteria.singing={P{0,-1},P{SNACK+1.75f,3},P{BRAINS0-.05f,2},P{BRAINS0+1.72f,3},P{CH1-.4f,-1}};smallpox.singing={P{0,-1},P{INFECT-.05f,1},P{DIE+.7f,-1},P{SNACK+1.75f,3},P{CH1-.4f,-1}};
        for(auto* p:gods())for(auto k:{P{CH1-.4f,2},P{ECHO-.05f,3},P{DANCE+.2f,-1},P{POWER-.05f,2},P{NEWGOD-.4f,-1}})p->singing.push_back(k);
        felix.singing={P{0,-1},P{SEATS-.05f,1},P{CHATBOT-.1f,-1},P{DECADES-.05f,2},P{YET3C-.05f,-1}};
        june.singing={P{0,-1},P{CHATBOT-.05f,2},P{YET3A-.05f,-1}};okafor.singing={P{0,-1},P{CANT-.05f,2},P{YET3B-.05f,-1}};
        for(auto* p:company()){std::stable_sort(p->singing.begin(),p->singing.end(),[](auto& a,auto& b){return a.x<b.x;});p->place(-1,{0,-6000,0},0);p->at(-1).arms(DOWN).face(CALM).look(HOUSE).over(.1f);}
        opening();verse1();taunts();chorus1();verse2();chorus2();bridge();chorus3();outro();
        lamps();settle();length=S.duration;
        for(auto* p:company())p->settleCuts(cutting());
    }
    vector<Part*> gods(){return {&tiger,&scorpion,&whaleGod,&redwoodGod,&bacteria,&smallpox};}
    vector<Part*> company(){auto v=gods();for(auto* p:{&ape,&june,&felix,&okafor,&ada,&albert})v.push_back(p);return v;}
    static float perch(int k){return k==4||k==5?PERCH:0;}
    V chairAt(int k)const{return seat(k)+V{0,perch(k),0};}
    V headOf(int k)const{return chairAt(k)+V{0,k==4||k==5?900.f:1360.f,0};}
    void seated(float t){auto v=gods();for(int k=0;k<6;k++)v[k]->place(t,chairAt(k),facing_(k));ape.place(t,chairAt(6),facing_(6));}
    void off(Part& p,float t){p.place(t,{0,-6000,0},0);}
    // Everybody at once, each a touch different, the pose the next shot opens on.
    void hush(float t,Mood m,V look,float lean=0){int i=0;for(auto* p:gods()){float s=(i++&1)?1:-1;p->at(t).arms(DOWN).face(m).look(look).head(0,0,.03f*s).spine(lean).hips({0,0,0}).over(.1f);}}

    // ---------------------------------------------------------------- dancing: a step to the side and back, two beats each
    void soul(Part& p,float from,float to,Arms a,Arms b,int phase=0,float big=1){
        int n=phase;
        for(int q=int(ceilf(S.beat(from)));S.time(q+1)<to;q+=2,n++){
            const float s=n&1?1.f:-1.f,t=S.time(q);const Arms& x=n&1?a:b;
            p.at(t-.24f).left(x.l).right(x.r).over(.46f,.07f);
            p.at(t-.20f).hips({s*52*big,-16*big,0},s*.10f*big,s*.045f*big).spine(.02f,-s*.055f*big,s*.07f*big,.12f).head(-.02f,s*.05f,-s*.07f*big).over(.52f,.06f);
            p.at(t+.44f).hips({s*34*big,4,0},s*.06f*big,s*.02f*big).over(.44f,.04f);
        }
    }

    // ================================================================ just a fable
    float LAUGHS=0;
    void opening(){
        LAUGHS=S.time(ceilf(S.beat(23.6f)));
        const float bar=S.time(S.beat(LAUGHS)+4)-LAUGHS,p1=LAUGHS+bar,p2=p1+bar,p3=p2+bar,p4=p3+bar;
        shoot(0,0,{{260,3300,-1500},4700,0,.02f,.0f,V{-260,-1950,900}},{{500,3300,-1500},2700,0,.02f,.0f,V{-500,-1950,900}});
        shoot(FABLE-.9f,0,{{0,1230,-500},2700,0,.12f,.09f},{{0,1230,-500},1650,0,.12f,.07f});
        shoot(GODS-.12f,ALL,{{0,1560,-900},6000,0,.09f,.08f},{{-265,1770,-900},4100,0,.09f,.08f});
        shoot(EVERY-.12f,GODS_,{{-40,1240,-1500},3700,0,.13f,.05f,V{60,0,0}},{{-560,1280,-1500},1900,0,.13f,.0f,V{1300,0,0}});
        shoot(ME-.12f,AP,{{-1470,1230,-150},1500,.12f,.02f,.05f},{{-1590,1210,-150},1000,.12f,.02f,.05f});
        shoot(MOVES-.12f,AP|T,{{-1130,1130,-60},1900,.16f,.14f,.05f},{{-1260,1130,-60},1130,.16f,.14f,.05f});
        shoot(BAG-.12f,AP|T,{{-1420,1250,-200},1700,.16f,.02f,.05f},{{-1610,1230,-200},1060,.16f,.02f,.05f});
        shoot(HUSH,GODS_,{{-60,1210,-1400},3700,0,.20f,.06f},{{-700,1240,-1400},2050,0,.20f,.05f});
        shoot(LAUGHS-.10f,ALL,{{0,1560,-900},5700,0,.07f,.06f},{{-265,1750,-900},4050,0,.07f,.06f});
        shoot(p1-.10f,T|SC,{{-1190,1440,-1700},2250,-.10f,.03f,.05f},{{-1190,1500,-1700},1450,-.10f,.03f,.05f});
        shoot(p2-.10f,RW|W,{{-30,1520,-2200},2400,0,.02f,.05f},{{-30,1620,-2200},1500,0,.02f,.05f});
        shoot(p3-.10f,GERMS,{{1130,1300,-1800},1950,.10f,.03f,.05f},{{1130,1330,-1800},1350,.10f,.03f,.05f});
        shoot(p4-.10f,AP|T|SC,{{-1330,1330,-500},2300,.10f,.02f,.05f},{{-1600,1300,-200},1300,.12f,.02f,.05f});
        // the lights find them, one line of a song at a time
        seated(-.5f);
        const Arms strike[6]={{CLAWED,HIP},FOLD,{HIP,CHESTED},{ALOFT,HIP},{HIP,VEE},{VEE,HIP}};const Mood sort[6]={SLY,SMUG,DELIGHT,ARCH,BEAM,SLY};
        int k=0;for(auto* p:gods()){p->at(GODS-.3f).left(strike[k].l).right(strike[k].r).face(sort[k]).look(HOUSE).head(-.03f,0,k&1?.05f:-.05f).spine(-.02f,0,0,.25f).over(.1f);p->feel(GODS-.1f,.35f);k++;}
        ape.at(GODS-.3f).left(WELCOME).right(WELCOME).face(BEAM).look(HOUSE).head(-.03f,-.3f,0).over(.1f);ape.at(GODS+.7f).left(HEART).right(BESIDE).face(DELIGHT).head(0,-.25f,.05f).over(.5f);
        // every god backs a creature
        k=0;for(auto* p:gods()){V q=home(k);bool l=k%2==0;p->at(EVERY-.3f).arms(DOWN).left(l?PRESENT:DOWN).right(l?DOWN:PRESENT).face(sort[k]).look(q+Y*120).head(.10f).spine(.06f).over(.1f);
            p->at(t0("creature",EVERY)-.1f+.05f*k).left(l?HIP:DOWN).right(l?DOWN:HIP).face(SMUG).look(HOUSE).head(-.02f,0,l?.06f:-.06f).spine(-.02f,0,0,.2f).over(.5f);k++;}
        // me? I backed the apes
        ape.at(ME-.3f).left(OFFER).right(DOWN).face(ARCH).look(HOUSE).head(0,-.5f,0).spine(0).over(.1f);
        ape.at(ME+.05f).right(HEART).face(DELIGHT).look({500,1350,6000}).head(-.02f,-.45f,.06f).over(.4f);
        ape.at(APES-.25f).left(TINYPALM).face(TENDER).look({-1200,1150,150}).head(.10f,.05f,.05f).over(.5f);
        ape.at(APES+.55f).face(SMUG).look(HOUSE).head(0,-.45f,-.05f).over(.45f);
        // a few more moves: one finger, one square
        ape.place(MOVES-.13f,TC+V{1590*sinf(-97*deg),0,-1590*cosf(-97*deg)},.80f);
        ape.at(MOVES-.3f).left(HIP).right(DOWN).face(EARNEST).look(square(-4)+Y*60).head(.12f,.12f,0).spine(.10f,0,0).over(.1f);
        ape.holds.push_back({0,MOVED-1.35f,MOVED+.30f,[this](float t){float u=t-MOVED;V tip=square(START,254+70*ss(-.62f,-.42f,u)-70*ss(-.20f,.0f,u)+90*ss(.08f,.35f,u));Frame f=Frame::look({},unit(V{.52f,-.80f,.18f}),unit(V{.70f,.60f,0}));f.o=tip-f.z*180.f;return f;},POINT,.42f,.40f});
        ape.at(MOVED+.25f).left(HIP).face(SMUG).look(HOUSE).head(0,-.35f,.06f).spine(-.02f).over(.4f);
        // in the bag
        ape.place(BAG-.13f,chairAt(6),facing_(6));
        ape.at(BAG-.3f).arms(FOLD).face(SMUG).look(HOUSE).head(-.02f,-.4f,.05f).spine(-.04f,0,0,.2f).over(.1f);
        ape.at(t0("game",BAG)-.1f).left(FOLD_OVER).right(THUMBS).face(BEAM).head(-.04f,-.4f,-.06f).over(.4f);
        tiger.at(BAG-.3f).arms(DOWN).left(HIP).face(ARCH).look(chairAt(6)+Y*1300).head(.02f,-.5f,.05f).spine(0).over(.1f);
        // they all look at what he has backed, and then they laugh
        hush(HUSH-.2f,ARCH,square(-4)+Y*60,.26f);for(auto* p:gods()){p->at(HUSH-.19f).arms(LEANT).over(.1f);p->feel(HUSH,.0f);p->feel(LAUGHS,.9f);}
        k=0;for(auto* p:gods()){p->at(HUSH+.75f+.08f*k).face(k%2?SHOCK:ARCH).look(k%2?headOf((k+5)%6):headOf((k+1)%6)).head(.02f,k%2?.35f:-.35f,0).spine(.14f).over(.5f);k++;}
        k=0;for(auto* p:gods()){p->at(LAUGHS-.3f).arms(k%2?BELLY:Arms(HIP)).face(BEAM).look(HOUSE).head(-.14f,0,k%2?.08f:-.08f).spine(-.06f,0,0,.3f).over(.1f);laugh(*p,LAUGHS,LAUGHS+1.5f,k);k++;}
        ape.at(LAUGHS-.3f).arms(SHRUG).face(ARCH).look({-900,1300,-1800}).head(0,.35f,.05f).spine(0).over(.1f);ape.feel(LAUGHS,.6f);
        ape.at(LAUGHS+1.0f).arms(DOWN).left(HIP).face(SMUG).look(HOUSE).head(0,-.3f,.05f).over(.5f);
        // each of them, for the first time
        tiger.at(p1-.3f).left(CLAWED).right(HIP).face(SLY).look(HOUSE).head(0,.1f,.05f).over(.1f);tiger.at(S.time(S.beat(p1)+2)-.15f).left(HIP).right(CLAWED).head(0,.1f,-.06f).face(BEAM).over(.4f);
        scorpion.at(p1-.3f).arms(FOLD).face(SMUG).look(HOUSE).head(.02f,.05f,-.04f).over(.1f);scorpion.at(S.time(S.beat(p1)+2)-.15f).left(with(AHEAD,POINT)).right(HIP).head(.02f,.05f,.05f).over(.4f);
        redwoodGod.at(p2-.3f).left(HIP).right(HEART).face(ARCH).look(HOUSE).head(-.05f,0,.03f).over(.1f);redwoodGod.at(S.time(S.beat(p2)+2)-.15f).right(with(ALOFT,POINT)).face(BEAM).over(.45f);
        whaleGod.at(p2-.3f).left(CHESTED).right(DOWN).face(DELIGHT).look(HOUSE).head(.02f,0,-.04f).over(.1f);whaleGod.at(S.time(S.beat(p2)+2)-.15f).left(TEMPLE).face(SMUG).head(.02f,0,.05f).over(.45f);
        bacteria.at(p3-.3f).left(DOWN).right(VEE).face(BEAM).look(HOUSE).head(-.03f,0,.06f).over(.1f);smallpox.at(p3-.3f).left(VEE).right(DOWN).face(BEAM).look(HOUSE).head(-.03f,0,-.06f).over(.1f);
        for(auto* p:{&bacteria,&smallpox})p->at(S.time(S.beat(p3)+2)-.15f).arms(FOLD).face(SMUG).head(.03f,0,0).over(.35f);
        ape.at(p4-.3f).arms(DOWN).left(HIP).face(SMUG).look(HOUSE).head(0,-.35f,.05f).over(.1f);ape.at(p4+.35f).right(HEART).face(BEAM).over(.4f);
        for(auto* p:{&tiger,&scorpion})p->at(p4-.3f).arms(HIP).face(ARCH).look(chairAt(6)+Y*1300).head(.02f,-.45f,0).over(.1f);
        ape.holds.push_back({0,ME-.13f+100,ME+100.1f,[](float){return Frame{};},FLAT}); // (kept clear of every shot)
        ape.holds.pop_back();
    }
    const Arm TINYPALM{{.16f,-.20f,.66f},{-.10f,.05f,.98f},{.05f,-1,.05f},{.55f,-.84f,-.10f},FLAT};   // something small on an open hand
    // Shoulders and ribs shake, the head goes back; every laugh runs down.
    void laugh(Part& p,float from,float to,int k){
        p.at(from+.02f*k).face(HAHA).over(.22f,0);p.at(to-.25f).face(BEAM).over(.45f,0);
        int i=0;for(float t=from+.05f*k;t<to;t+=.30f,i++){float w=1-.6f*(t-from)/(to-from);p.at(t).shoulders(i&1?-6*w:16*w,i&1?-6*w:16*w).over(.20f,0);p.at(t+.02f).head(-.14f*w+(i&1?.035f:-.02f),0,(k%2?.08f:-.08f)).over(.22f,0);}
        p.at(to).shoulders(0,0).over(.4f,0);
    }

    // ================================================================ what each of them has
    void verse1(){
        const float champ=t0("winning",BACTERIA),armor=t0("no armor",THEYLOOK);
        shoot(TIGER-.12f,T,{{-1330,1430,-1450},1700,-.12f,.02f,.05f},{{-1420,1460,-1450},1100,-.12f,.02f,.05f});
        shoot(REDWOOD-.12f,RW,{{-330,1500,-2200},2500,.04f,-.05f,.0f,V{0,900,0}},{{-368,1290,-2200},1950,.04f,-.03f,.0f,V{0,260,0}}); // in 9:16 her face stays above the words
        shoot(SCORPION-.12f,SC,{{-930,1520,-1900},1750,.10f,.0f,.05f},{{-940,1560,-1900},1150,.10f,.0f,.05f});
        shoot(WHALE-.12f,W,{{470,1230,-1700},2500,.0f,.05f,.04f},{{430,1290,-1700},1500,.0f,.05f,.04f});
        shoot(BACTERIA-.12f,B,{{1090,1300,-1800},1800,.12f,.03f,.05f},{{1010,1150,-1800},1200,.12f,.03f,.05f},SIGN_IRIS);
        shoot(THEYLOOK-.12f,T|SC|RW,{{-880,1010,150},1550,-.22f,.02f,.06f},{{-1070,1080,150},1160,-.22f,.02f,.05f});
        shoot(SKINNY-.12f,T|SC,{{-1000,905,215},900,.10f,.05f,.06f},{{-1010,915,215},620,.10f,.05f,.06f});
        shoot(POX-.12f,GERMS,{{1190,1290,-1750},1750,.10f,.02f,.06f},{{1240,1310,-1750},1120,.10f,.02f,.06f});
        shoot(FORNOW-.12f,AP|T,{{-1480,1240,-200},1600,.14f,.02f,.05f},{{-1600,1220,-200},1040,.14f,.02f,.05f});
        shoot(BRAIN-.15f,AP,{{-1350,1190,-60},1050,.16f,.06f,.06f},{{-1440,1200,-60},830,.16f,.06f,.06f});
        for(auto* p:gods())p->feel(TIGER,.75f);ape.feel(TIGER,.7f);
        tiger.at(TIGER-.3f).arms(HIP).face(SLY).look(HOUSE).head(.02f,.1f,.05f).spine(0).over(.1f);
        tiger.at(t0("claws")-.18f).left(CLAWED).right(CLAWED).face(BEAM).head(-.03f,.05f,-.05f).spine(.05f,0,0,.2f).over(.32f,.12f);
        tiger.at(t0("claws")+.30f).left(CLAWED).right(with(HOLDUP,CLAWED.f)).face(SLY).head(.04f,.1f,.06f).over(.4f);
        redwoodGod.at(REDWOOD-.3f).left(HIP).right(HEART).face(SMUG).look(HOUSE).head(-.04f).spine(0).over(.1f);
        redwoodGod.at(t0("height")-.25f).right(with(ALOFT,POINT)).face(DELIGHT).look({-368,1750,1900}).head(-.01f,0,.03f).over(.4f);
        scorpion.at(SCORPION-.3f).arms(FOLD).face(SMUG).look(HOUSE).head(.03f,-.05f,.03f).over(.1f);
        scorpion.at(t0("poison",SCORPION)-.1f).left(with(ALOFT,POINT)).right(HIP).head(-.03f,-.05f,-.05f).over(.4f);
        scorpion.at(ITCHING-.2f).arms(GUARD).face(SCOLD).spine(.08f,0,.10f).head(.05f,-.1f,0).over(.35f,.10f);
        for(int i=0;i<3;i++)scorpion.at(ITCHING+.30f+i*.32f).spine(.09f,i&1?.03f:-.03f,i&1?.16f:-.12f).hips({i&1?26.f:-26.f,-14,0}).over(.3f,.05f);
        whaleGod.at(WHALE-.3f).left(CHESTED).right(DOWN).face(DELIGHT).look(HOUSE).head(0).spine(0).over(.1f);
        whaleGod.at(t0("brain",WHALE)-.15f).left(PRESENT).right(TEMPLE).face(SMUG).head(.02f,.12f,.05f).over(.4f);
        whaleGod.at(TRUCK-.05f).left(WELCOME).right(HIP).face(BEAM).look(TC+V{640,1000,-700}).head(.06f,.3f,0).over(.35f,.1f);
        bacteria.at(BACTERIA-.3f).left(DOWN).right(HIP).face(SMUG).look(HOUSE).head(.02f,.05f,.05f).spine(0).over(.1f);
        bacteria.at(champ-.2f).left(PRESENT).face(BEAM).head(0,.2f,-.05f).over(.4f);
        bacteria.at(MUCK-.15f).left(HIP).right(HIP).face(SLY).head(.02f,.05f,.08f).look(HOUSE).over(.4f);
        for(auto* p:{&tiger,&scorpion,&redwoodGod})p->at(THEYLOOK-.3f).arms(LEANT).face(ARCH).look(square(-4)+Y*150).spine(.24f).head(.10f).hips({0,0,0}).over(.1f);
        tiger.at(armor+.4f).face(BEAM).head(.04f,.15f,0).over(.4f);scorpion.at(armor+.8f).face(SMUG).head(.05f,-.2f,0).over(.4f);
        for(auto* p:{&tiger,&scorpion})p->at(SKINNY-.3f).arms(LEANT).face(SMUG).look(square(-4)+Y*150).spine(.30f).head(.12f).over(.1f);
        smallpox.at(POX-.3f).arms(BELLY).face(BEAM).look(HOUSE).head(-.10f,0,.06f).spine(-.03f).over(.1f);laugh(smallpox,POX+.1f,INFECT-.25f,1);
        smallpox.at(INFECT-.12f).left(SHRUG).right(SHRUG).face(SLY).look(HOUSE).head(.02f,-.08f,.08f).over(.35f);
        smallpox.at(DIE-.12f).left(HIP).right(with(HUSHED,POINT)).face(SMUG).head(.05f,.05f,-.08f).over(.35f);
        bacteria.at(POX-.3f).arms(DOWN).left(HIP).face(BEAM).look(HOUSE).head(-.05f,.2f,0).over(.1f);bacteria.at(INFECT+.3f).face(ARCH).look(headOf(5)).head(.02f,.45f,0).over(.4f);
        // for now
        ape.place(FORNOW-.13f,chairAt(6),facing_(6));
        ape.at(FORNOW-.3f).left(TINYPALM).right(DOWN).face(EARNEST).look(HOUSE).head(.02f,-.4f,0).spine(0).over(.1f);
        ape.at(FORNOW+.15f).right(WAG).face(SLY).head(.04f,-.42f,.06f).over(.35f);
        ape.at(TRICK-.1f).right(TEMPLE).face(ARCH).head(.02f,-.42f,-.06f).over(.4f);
        ape.at(BRAIN-.3f).left(TINYPALM).right(TEMPLE).face(TENDER).look({-1330,1210,60}).head(.08f,.0f,.04f).over(.1f);
        tiger.at(FORNOW-.3f).arms(HIP).face(ARCH).look(chairAt(6)+Y*1300).head(0,-.5f,0).spine(0).over(.1f);
    }

    // ================================================================ four cards on the table
    float SAID[4]{};
    void taunts(){
        SAID[0]=S.at("said",SNACK+1.2f);SAID[1]=S.at("said",SAID[0]+1);SAID[2]=S.at("said",SAID[1]+1);SAID[3]=S.at("said",SAID[2]+1);
        shoot(SNACK-.12f,T|SC,{{-1010,1310,-1450},2350,-.06f,.03f,.05f},{{-1200,1060,-1450},1520,-.06f,.07f,.05f},SIGN_IRIS);
        shoot(NOSTING-.12f,SC,{{-600,1330,-1850},2350,.02f,.02f,.05f},{{-900,1040,-1850},1450,.02f,.02f,.05f},SIGN_IRIS);
        shoot(SKY-.12f,RW,{{0,1370,-2100},3050,.0f,-.02f,.0f,V{0,150,0}},{{-350,1180,-2100},1950,.0f,-.0f,.0f,V{0,200,0}},SIGN_IRIS);
        shoot(BRAINS0-.12f,B,{{1010,1260,-1800},2300,.10f,.03f,.05f},{{960,1100,-1800},1400,.06f,.03f,.05f},SIGN_IRIS);
        const float cut[4]={SAID[0]-.06f,SAID[1]-.02f,SAID[2]-.06f,SAID[3]-.05f};
        for(int i=0;i<4;i++)shoot(cut[i],GERMS,{{1130,1300+i*8.f,-1800},1750-i*40.f,i&1?-.06f:.08f,.02f,.03f},{{1130,1320,-1800},1220-i*20.f,i&1?-.06f:.08f,.02f,.03f});
        
        // tiger
        tiger.at(SNACK-.3f).left(HIP).right(HIP).face(ARCH).look(HOUSE).head(.02f,.05f,.05f).spine(0).over(.1f);
        tiger.at(t0("no fangs",SNACK)-.12f).left(PRESENT).face(SHOCK).look(TC+V{500*-1.5f,1100,-900}).head(.04f,.3f,0).over(.32f);
        tiger.at(t0("snack")-.18f).left(HIP).right(CLAWED).face(BEAM).look(HOUSE).head(-.04f,.05f,-.08f).over(.32f,.12f);
        scorpion.at(SNACK-.3f).arms(FOLD).face(SMUG).look(headOf(0)).head(0,-.3f,0).over(.1f);
        // scorpion
        scorpion.at(NOSTING-.3f).arms(FOLD).face(SMUG).look(HOUSE).head(.03f,0,0).spine(0).over(.1f);
        scorpion.at(t0("no shell",NOSTING)-.12f).left(OFFER).right(HIP).face(ARCH).head(.02f,.2f,.06f).over(.32f);
        scorpion.at(COMEBACK-.12f).left(with(WELCOME,FLAT)).right(HIP).face(BEAM).head(-.03f,.05f,-.06f).over(.32f,.1f);
        // redwood
        redwoodGod.at(SKY-.3f).left(DOWN).right(HIP).face(ARCH).look(HOUSE).head(0,0,.05f).spine(0).over(.1f);
        redwoodGod.at(t0("sky",SKY)-.15f).left(with(ALOFT,POINT)).face(SMUG).head(.0f,0,-.03f).over(.38f);
        redwoodGod.at(t0("three hundred")-.12f).arms(VEE).face(BEAM).look(HOUSE).head(.0f,0,0).spine(.02f,0,0,.3f).over(.40f,.08f);
        // bacteria: nought for brains, nought for losses
        bacteria.at(BRAINS0-.3f).arms(SHRUG).face(ARCH).look(HOUSE).head(.02f,.05f,.08f).spine(0).over(.1f);
        bacteria.at(t0("and i've never")-.12f).right(PRESENT).left(HIP).face(BEAM).head(-.03f,-.15f,.06f).over(.35f);
        // the two smallest gods sing backing
        for(int i=0;i<4;i++)for(int q:{0,1}){Part& p=q?smallpox:bacteria;const float s=q?1:-1;
            p.at(cut[i]-.2f).left(i&1?(q?VEE:HIP):HEART).right(i&1?(q?HIP:VEE):HEART).face(BEAM).look(HOUSE).head(.02f,0,s*.08f).spine(.02f,-s*.04f,0).hips({s*24,0,0}).over(.1f);
            p.at(cut[i]+.28f).left(i&1?HEART:(q?VEE:DOWN)).right(i&1?HEART:(q?DOWN:VEE)).hips({-s*24,-8,0}).spine(.02f,s*.04f,0).head(-.02f,0,-s*.08f).over(.32f,.08f);}
    }

    // ================================================================ AND YET!
    const float WIND=68.72f;float mid=0,mid2=0;
    void chorus1(){
        shoot(WIND,ALL,{{0,1720,-500},5300,0,.05f,.06f},{{0,1850,-500},3100,0,.05f,.06f});
        shoot(LIST1+.02f,AP|T|SC|RW|W|B,{{0,1470,300},3900,0,.03f,.05f},{{-60,1650,300},2850,0,.03f,.05f});
        shoot(TAMED-.12f,0,{{-900,960,480},1650,-.18f,.26f,.0f,V{560,0,200}},{{-900,960,480},1050,-.18f,.26f,.0f,V{560,0,200}});
        shoot(SPREAD_-.12f,GODS_,{{0,900,-400},4100,0,.42f,.10f},{{0,900,-400},2900,0,.52f,.08f});
        shoot(AINT-.12f,0,{{1000,2130,-1200},4900,-.05f,-.02f,.04f},{{1330,2130,-1200},2250,-.05f,-.02f,.04f});
        shoot(WALKED-.12f,0,{{1690,3620,-2700},1800,0,.04f,.05f},{{1720,3560,-2700},1250,0,.04f,.05f});
        mid=S.time(ceilf(S.beat(DANCE+.6f)));mid2=S.time(ceilf(S.beat(mid+2.4f)));
        shoot(YET1C-.12f,ALL,{{0,1700,-500},5500,0,.05f,.05f},{{0,1850,-500},3200,0,.05f,.05f});
        shoot(mid-.10f,T|SC|RW,{{-920,1480,-1900},2700,-.06f,.02f,.05f},{{-920,1560,-1900},1750,-.06f,.02f,.05f});
        shoot(mid+1.18f,W|GERMS,{{850,1400,-1950},2500,.08f,.02f,.05f},{{850,1450,-1950},1650,.08f,.02f,.05f});
        shoot(mid2-.10f,ALL,{{0,1700,-500},5000,0,.05f,.08f},{{0,1850,-500},3000,0,.05f,.08f});
        const V top=TC+V{0,H+16,330};
        for(auto* p:company())p->feel(WIND+.1f,1);
        seated(WIND-.01f);ape.place(WIND-.01f,top,0);
        ape.at(WIND-.2f).arms(BELLY).face(SLY).look(HOUSE).head(.12f).spine(.12f).hips({0,-70,0}).over(.1f);
        ape.at(CH1-.22f).arms(VEE).face(BEAM).look(HOUSE).head(-.05f).spine(-.03f,0,0,.35f).hips({0,0,0}).over(.34f,.12f);
        hush(WIND-.2f,SMUG,top+Y*1300);{int k=0;for(auto* p:gods()){p->at(CH1-.05f+.03f*k).arms(k%2?BOTHUP:STOPIT).face(SHOCK).head(-.05f,0,0).spine(-.05f).over(.28f);k++;}}
        // three cards, turned over
        ape.at(LIST1-.25f).arms(DOWN).face(ARCH).look(HOUSE).head(0).spine(0).over(.1f);
        const float w[3]={t0("claws",LIST1),t0("shell",LIST1),t0("poison",LIST1)};
        ape.at(w[0]-.18f).right(PRESENT).left(DOWN).head(.05f,-.25f,0).look({-750,1200,500}).over(.32f);ape.at(w[1]-.18f).right(OFFER).left(OFFER).head(.10f,0,.05f).look({0,1200,900}).over(.32f);ape.at(w[2]-.18f).right(DOWN).left(PRESENT).head(.05f,.25f,0).look({750,1200,500}).over(.32f);
        ape.at(YET1B-.16f).arms(VEE).face(BEAM).look(HOUSE).head(-.05f).spine(-.03f,0,0,.3f).over(.32f,.12f);
        {int k=0;for(auto* p:gods()){p->at(LIST1-.25f).arms(DOWN).face(ARCH).look({0,1200,300}).head(.03f).spine(0).over(.1f);p->at(YET1B-.10f+.03f*k).arms(k%2?SHRUG:HEART).face(SHOCK).head(-.05f,0,k%2?.05f:-.05f).over(.3f);k++;}}
        // the whole world lights up under their noses
        {int k=0;for(auto* p:gods()){p->at(SPREAD_-.3f).arms(LEANT).face(SHOCK).look(hub()+V{0,0,200}).head(.08f).spine(.20f).over(.1f);p->at(SPREAD_+.5f+.10f*k).face(k%2?ARCH:WORRY).look(headOf((k+1)%6)).head(.0f,k%2?.35f:-.35f,0).spine(.12f).over(.5f);k++;}}
        // they can't help it
        ape.at(YET1C-.3f).arms(VEE).face(BEAM).look(HOUSE).head(-.04f).spine(0,0,0,.3f).hips({0,0,0}).over(.1f);soul(ape,YET1C+.3f,SIZE-.5f,{with(ALOFT,POINT),HIP},{HIP,with(ALOFT,POINT)},0,1.1f);
        // They sit close: the redwood reaches straight up, and the whale swells and claps his chest, so no arm goes out into the face beside it.
        {const Arms tree=with(HIGH,SPRAY),a[6]={{CLAWED,HIP},{GUARD,GUARD},{OFFER,HEART},tree,{VEE,HIP},{HIP,VEE}},b[6]={{HIP,CLAWED},{HIP,with(AHEAD,POINT)},{HEART,OFFER},{HIP,HEART},{HIP,VEE},{VEE,HIP}};
            int k=0;for(auto* p:gods()){p->at(YET1C-.3f).arms(k==3?tree:k%2?Arms(VEE):Arms(HEART)).face(BEAM).look(HOUSE).head(-.03f).spine(0,0,0,.2f).hips({0,0,0}).over(.1f);soul(*p,YET1C+.3f,SIZE-.2f,a[k],b[k],k&1);p->at(mid+.4f).face(k%2?BEAM:DELIGHT).over(.4f);k++;}}
    }

    // ================================================================ how it works
    const V PED{560,0,1380};static constexpr float STAND=700;    // the scales and how high their stand is: both name signs hang above the lyric line
    const V CARP{-260,0,40};                                     // the car
    static constexpr float CARYAW=-.42f;
    float steering(float t)const{return .10f*sinf(t*1.7f)*(1-ss(ZILLION-.3f,ZILLION,t))+.75f*ss(RIGHTONE-.05f,RIGHTONE+.55f,t)*(1-.6f*ss(RIGHTONE+.8f,RIGHTONE+1.6f,t));}
    Frame car(float t)const{return Frame{CARP}.turn(Y,CARYAW+.10f*ss(RIGHTONE+.1f,RIGHTONE+1.0f,t));}
    void verse2(){
        shoot(SIZE-.12f,ALL,{{-60,1190,1300},3000,0,.03f,.05f},{{260,1360,1300},2800,0,.03f,.05f});
        shoot(WIRING-.10f,AP,{{170,1010,1380},2450,.0f,.05f,.06f},{{285,1180,1380},2550,.0f,.05f,.06f});
        shoot(BEAVER-.12f,0,{{-20,560,200},2450,-.05f,.04f,.05f},{{120,640,200},1600,-.05f,.04f,.05f});
        shoot(SEES-.12f,HJ,{{60,800,200},3150,.0f,.03f,.05f},{{330,900,200},1850,.0f,.03f,.05f});
        shoot(DAMMING-.12f,HJ,{{0,1690,0},5000,.06f,.03f,.05f},{{0,1700,0},2900,.06f,.03f,.05f});
        shoot(CATCHING-.12f,HJ,{{0,1230,0},3600,-.06f,.05f,.05f},{{-330,1350,0},2350,-.06f,.05f,.05f});
        shoot(TWOMOVES-.12f,ALL,{{0,1210,1300},3500,0,.03f,.05f},{{0,1290,1300},2450,0,.03f,.05f});
        shoot(KNOW-.12f,HJ,{{130,1230,-100},3900,.0f,.05f,.06f},{{60,1330,-100},2500,.0f,.05f,.05f});
        shoot(FIND-.12f,0,{{0,1180,0},4300,0,.0f,.06f},{{0,1180,0},3700,0,.0f,.05f});
        shoot(NERVE-.12f,HJ,{{-200,830,150},1900,-.10f,.08f,.06f},{{-240,850,150},1250,-.10f,.08f,.06f});
        shoot(ZILLION-.12f,HJ,{{-200,1230,0},3700,.0f,.05f,.08f},{{-240,1350,0},2500,.0f,.05f,.08f});
        // the size, and the wiring
        {const float x[6]={-1500,-960,960,-420,0,0};(void)x;seated(SIZE-.13f);ape.place(SIZE-.13f,{-560,0,FRONT},.20f);}
        hush(SIZE-.3f,ARCH,PED+Y*1210,.03f);for(auto* p:gods())p->feel(SIZE,.5f);ape.feel(SIZE,.7f);
        ape.at(SIZE-.3f).left(PRESENT).right(HIP).face(ARCH).look(HOUSE).head(0,.15f,.03f).spine(0).hips({0,0,0}).over(.1f);
        ape.at(t0("size",SIZE)-.1f).left(WAG).face(SMUG).head(.02f,.1f,-.06f).over(.4f);
        ape.at(WIRING-.3f).left(PRESENT).right(TEMPLE).face(DELIGHT).look(PED+V{-300,1400,0}).head(.04f,.35f,.03f).over(.1f);
        ape.at(t0("made",WIRING)-.2f).left(PRESENT).right(HIP).face(BEAM).look(HOUSE).head(0,.1f,-.05f).over(.45f);
        // a human sees the dam
        june.feel(SEES,.4f);june.place(SEES-.13f,{640,0,200},-.42f);
        june.at(SEES-.3f).left(HIP).right(DOWN).face(ARCH).look({-520,260,300}).head(.14f,-.15f,.04f).spine(.10f).over(.1f);
        june.at(FIGURES-.35f).right(TEMPLE).left(FOLD_OVER).face(EARNEST).head(.10f,-.12f,-.05f).spine(.04f).over(.45f);
        june.at(t0("how",FIGURES)-.05f).right(with(ALOFT,POINT)).left(HIP).face(DELIGHT).look(HOUSE).head(-.04f,.1f,.05f).spine(-.02f,0,0,.2f).over(.38f,.1f);
        june.place(DAMMING-.13f,{0,1292,-60},0);june.at(DAMMING-.3f).arms(HIP).face(SMUG).look(HOUSE).head(-.02f,0,.04f).spine(0,0,0,.2f).over(.1f);
        june.at(t0("rivers")-.25f).arms(VEE).face(BEAM).head(-.05f).over(.45f,.08f);
        june.place(CATCHING-.13f,{-900,0,350},.30f);june.at(CATCHING-.3f).left(ALOFT).right(HIP).face(DELIGHT).look({600,2300,-900}).head(-.10f,.2f,0).spine(0).over(.1f);
        june.at(t0("sun",CATCHING)-.2f).left(with(CUP,FLAT)).face(BEAM).head(-.06f,.25f,.06f).over(.45f);
        // two moves
        ape.place(TWOMOVES-.13f,{0,0,FRONT+60},0);seated2(TWOMOVES-.13f);
        ape.at(TWOMOVES-.3f).left(DOWN).right(HOLDTWO).face(SLY).look(HOUSE).head(.02f,0,.04f).spine(0).over(.1f);
        ape.at(PRED-.18f).right(PRESENT).left(DOWN).face(DELIGHT).look({-1000,1300,FRONT}).head(0,-.35f,0).over(.36f);
        ape.at(STEER-.18f).left(PRESENT).face(BEAM).look({1000,1300,FRONT}).head(0,.35f,0).over(.36f);
        hush(TWOMOVES-.3f,ARCH,{0,1300,FRONT});
        // the drive
        june.rides.push_back({KNOW-.13f,TWOEND,[this](float t){return car(t).at({0,2*sinf(t*23),-40});},CARYAW,[this](float t){return atan2f(car(t).z.x,car(t).z.z);}});june.cuts.push_back(KNOW-.13f);
        for(float c:{KNOW,NERVE,ZILLION})june.at(c-.3f).hips({0,-405,0}).kick(0,{70,-250,340}).kick(1,{70,-250,340}).spine(.04f).face(CALM).look({600,1100,7000}).head(0,.3f,0).over(.1f);
        for(int i=0;i<2;i++)june.holds.push_back({i,KNOW-.13f,TWOEND,[this,i](float t){const float s=i?-1.f:1.f;Frame w=car(t)*Frame{WHEEL}.turn(X,-.95f).turn(Y,-steering(t));V o=w.at({s*WHEELR*.93f,0,WHEELR*.36f}),up=w.dir(unit(V{-s*.36f,0,.93f})),out=car(t).dir(unit(V{s*.10f,-.30f,.95f}));return fist(o,up,out,i);},GRIP,.02f,.02f});
        june.at(KNOW+.25f).face(EARNEST).look({1150,1900,-300}).head(-.05f,.45f,0).over(.4f);
        june.at(YELLOW-.05f).face(SLY).look({1150,1900,-300}).head(-.04f,.40f,.05f).over(.4f);june.at(APPEAR+.02f).face(SMUG).look(HOUSE).head(.02f,.3f,-.05f).over(.3f);
        june.at(NERVE-.25f).face(EARNEST).look(CARP+V{0,700,400}).head(.14f,.15f,0).over(.1f);
        june.at(ZILLION-.25f).face(SHOCK).look({300,1500,4000}).head(0,.3f,0).over(.1f);june.at(PICK-.1f).face(EARNEST).head(.05f,.25f,.03f).over(.4f);june.at(RIGHTONE+.05f).face(BEAM).look(HOUSE).head(-.02f,.35f,-.05f).over(.35f);
    }
    const float TWOEND=POWER-.125f;
    const Arm HOLDTWO{{.30f,.20f,.50f},{-.02f,.98f,.16f},{.05f,.12f,-1},{.72f,-.68f,.05f},fingers(.02f,.04f,1.48f,1.52f,.18f,V{.10f,-.60f,.62f},.8f)}; // two fingers
    void seated2(float t){auto v=gods();for(int k=0;k<6;k++)v[k]->place(t,chairAt(k),facing_(k));}

    // ================================================================ once more, in front of the table
    static constexpr float FRONTROW=960;                                // where the children stand in 9:16
    static constexpr float LINE[7]={-1300,-650,1300,650,-1850,1850,0};  // tiger, scorpion, whale, redwood, bacteria, smallpox, ape
    void chorus2(){
        const float farms=t0("farms",TAMED2),aint=t0("and they ain't",TAMED2);
        shoot(POWER-.12f,ALL,{{0,1580,900},5000,0,.03f,.06f},{{0,2180,900},3520,0,.03f,.05f});
        shoot(CH2-.12f,ALL,{{0,1420,FRONT},5300,0,.03f,.05f},{{0,2230,FRONT},3520,0,.03f,.04f});
        shoot(TAMED2-.12f,T|SC|AP,{{-640,1330,FRONT},2700,.08f,.02f,.05f},{{-640,1380,FRONT},1900,.08f,.02f,.05f});
        shoot(farms-.10f,RW|W|AP,{{640,1420,FRONT},2700,-.08f,.02f,.05f},{{640,1480,FRONT},1900,-.08f,.02f,.05f});
        shoot(aint-.12f,ALL,{{0,1420,FRONT},5000,0,.03f,.06f},{{0,2230,FRONT},3520,0,.03f,.05f});
        shoot(WALKED2-.12f,AP,{{640,1960,-300},5800,-.05f,-.01f,.05f},{{900,2050,-300},3100,-.05f,-.01f,.05f});
        shoot(YET2C-.12f,ALL,{{0,1420,FRONT},4900,0,.03f,.0f},{{0,2230,FRONT},3480,0,.03f,.0f});
        auto v=company();v.resize(7);
        // Seven in a line: arms go straight up between the heads, and wide only past the end or over a child.
        // On a phone the children make a front row, so that nobody is cut off and everybody is bigger.
        const bool rows=aspect<1;const Arms UP[7]={rows?Arms(HIGH):Arms(HIGH,VEE),HIGH,rows?Arms(HIGH):Arms(VEE,HIGH),HIGH,Arms(HIGH,VEE),Arms(VEE,HIGH),HIGH};
        for(int k=0;k<7;k++){const bool kid=k==4||k==5;const V at=rows&&kid?V{k==4?-FRONTROW:FRONTROW,0,FRONT+430}:V{LINE[k],0,k==6?FRONT+90:FRONT-60*fabsf(LINE[k])/1830.f};v[k]->place(POWER-.13f,at,-at.x/9000.f);v[k]->feel(POWER,1);
            v[k]->at(POWER-.3f).arms(UP[k]).face(BEAM).look(HOUSE).head(-.04f).spine(0,0,0,.25f).hips({0,0,0}).stand().over(.1f);
            const bool l=k%2;soul(*v[k],POWER+.35f,YET2B-.3f,{with(HIGH,POINT),HIP},{HIP,with(HIGH,POINT)},0,k==3?.6f:1.15f);const Arms one{UP[k].l,HIP},two{HIP,UP[k].r};soul(*v[k],YET2B+.3f,NEWGOD-.2f,l?one:two,l?two:one,0,k==3?.6f:1.15f);
            for(float hit:{CH2,YET2B,YET2C})v[k]->at(hit-.15f).arms(UP[k]).face(BEAM).head(-.05f).over(.3f,.12f);
            // a leg out on the second half of every bar
            for(int b=int(ceilf(S.beat(CH2+.5f)/4))*4;S.time(b+3)<NEWGOD-.3f;b+=4){v[k]->at(S.time(b+2)-.28f).kick(l,{120,-600,300}).over(.34f,0);v[k]->at(S.time(b+2)+.12f).stand().over(.36f,0);}}
        ape.at(WALKED2-.3f).left(with(ALOFT,POINT)).right(HIP).face(BEAM).look(MOON).head(-.12f,.2f,0).spine(-.02f,0,0,.2f).hips({0,0,0}).stand().over(.1f);
        ape.at(t0("in their blood",WALKED2)-.15f).left(ALOFT).right(ALOFT).look(HOUSE).head(-.04f).over(.4f);
    }

    // ================================================================ a chair pulls itself up
    static constexpr V CHAIR{1900,0,-160};static constexpr float CHAIRYAW=-1.02f;
    Frame chairNow(float t)const{float u=ss(NEWGOD+.10f,t0("chair",NEWGOD)+.55f,t);return Frame{mix(CHAIR+V{1900,0,250},CHAIR,u)}.turn(Y,CHAIRYAW-.35f*(1-u));}
    float SUMS[4]{},LAUGHING=0,REPAINT=0;
    void bridge(){
        SUMS[0]=t0("billions",CHIP)-.15f;SUMS[1]=t0("a hundred",FASTB)-.15f;SUMS[2]=LOWBALL-.05f;SUMS[3]=t0("ten thousand",STILL)-.12f;LAUGHING=LAUGHED-.1f;REPAINT=DUMB+.75f;
        shoot(NEWGOD-.12f,GERMS|W|AP,{{1330,1050,-300},3300,-.16f,.05f,.05f},{{1500,1120,-300},2100,-.16f,.05f,.05f});
        shoot(PIECE-.12f,GERMS,{{1195,980,0},1750,.55f,.14f,.06f},{{1035,980,97},940,.55f,.14f,.06f});
        shoot(NOBODY-.12f,0,{{1100,890,70},950,.62f,.08f,.08f},{{1100,890,70},700,.62f,.08f,.08f});
        shoot(JUSTBRAIN-.12f,AP|T,{{-1480,1250,-200},1650,.14f,.02f,.06f},{{-1610,1230,-200},1040,.14f,.02f,.06f});
        shoot(CHIP-.12f,AP,{{-420,1300,0},4600,0,.02f,.05f},{{0,2080,0},3000,0,.02f,.04f});
        shoot(LOWBALL-.12f,AP,{{-130,1187,0},4750,0,.02f,.05f},{{0,2080,0},2950,0,.02f,.05f});
        shoot(STATUES-.12f,GODS_,{{-60,1400,-1500},3500,0,.05f,.07f},{{-60,1500,-1500},2300,0,.05f,.06f});
        shoot(COPY-.12f,EI,{{0,1230,-500},3300,.0f,.05f,-.35f},{{0,1250,-500},2150,.0f,.05f,-.30f});
        shoot(MEMORY-.10f,0,{{0,850,0},4200,.10f,.04f,.05f},{{0,1050,0},2250,.10f,.04f,.05f});
        shoot(MOLD-.35f,0,{{0,860,0},2900,-.06f,.04f,.05f},{{0,930,0},2100,-.06f,.04f,.05f});
        shoot(SIX-.12f,T|SC|RW|W|B,{{-640,1330,-1200},4700,0,.04f,.05f},{{-1500,1330,-900},2500,0,.04f,.05f});
        shoot(DUMB-.12f,T|SC|RW,{{-1500,1290,-700},2900,.0f,.03f,.06f},{{-1840,1270,-500},1750,.0f,.03f,.06f});
        for(auto* p:company())p->feel(NEWGOD,.15f);
        seated(NEWGOD-.13f);
        hush(NEWGOD-.3f,ARCH,{2600,900,0});{int k=0;for(auto* p:gods()){p->at(NEWGOD+.8f+.07f*k).face(k%2?WORRY:SHOCK).look(CHAIR+Y*1000).head(-.02f,.25f,0).spine(-.03f).over(.5f);k++;}}
        ape.at(NEWGOD-.3f).arms(DOWN).face(ARCH).look(CHAIR+Y*1100).head(0,0,.03f).spine(0).hips({0,0,0}).stand().over(.1f);
        for(auto* p:{&bacteria,&smallpox})p->at(PIECE-.3f).arms(LEANT).face(ARCH).look(square(NOW)+Y*200).head(.08f,.1f,0).spine(.16f).over(.1f);
        ape.at(JUSTBRAIN-.3f).left(TEMPLE).right(DOWN).face(EARNEST).look(square(NOW)+Y*150).head(.02f,-.02f,.03f).spine(0).over(.1f);
        ape.at(MINE-.2f).left(HEART).face(WORRY).look(HOUSE).head(.02f,-.4f,.05f).over(.45f);ape.at(MINE+.75f).look(square(NOW)+Y*150).head(.02f,.0f,-.02f).over(.6f);
        tiger.at(JUSTBRAIN-.3f).arms(HIP).face(ARCH).look(square(NOW)+Y*150).head(.02f,.2f,0).spine(0).over(.1f);
        // the sum
        ape.rides.push_back({CHIP-.13f,STATUES-.13f,[this](float){return aspect>1?V{-1900,0,350}:V{-120,0,500};},.34f,[this](float){return aspect>1?.34f:.0f;}});ape.cuts.push_back(CHIP-.13f);ape.cuts.push_back(STATUES-.13f);ape.feel(CHIP,.5f);
        ape.at(CHIP-.3f).left(OFFER).right(DOWN).face(ARCH).look({300,1900,0}).head(-.05f,.3f,0).spine(0).over(.1f);ape.at(SUMS[0]).left(PRESENT).face(SHOCK).head(-.05f,.3f,.04f).over(.4f);
        ape.at(FASTB-.05f).left(TEMPLE).right(HIP).face(EARNEST).look(HOUSE).head(.02f,.05f,0).over(.45f);
        ape.at(LOWBALL-.3f).left(with(BESIDE,FLAT)).right(HIP).face(ARCH).look(HOUSE).head(0,.1f,.06f).over(.1f);ape.at(SUMS[3]).right(HEART).left(PRESENT).face(SHOCK).look({300,900,0}).head(.02f,.3f,0).over(.4f);
        // statues: caught in the middle of a thought
        {const Arms a[6]={{CLAWED,HIP},{with(AHEAD,POINT),HIP},{WELCOME,CHESTED},{HIP,with(ALOFT,POINT)},{VEE,HIP},{HIP,SHRUG}};const Mood m[6]={SLY,EARNEST,BEAM,ARCH,DELIGHT,SHOCK};int k=0;
            for(auto* p:gods()){p->at(STATUES-.3f).left(a[k].l).right(a[k].r).face(m[k]).look(HOUSE+V{(k-2.5f)*500,0,0}).head(0,.1f*(k-2.5f)*.4f,k&1?.05f:-.05f).spine(0).hips({0,0,0}).hush(k==2?.6f:.2f).over(.1f);p->at(COPY).hush(0).over(.2f);k++;}}
        // Einstein, over and over
        albert.place(COPY-.13f,{0,0,0},0);albert.feel(COPY,.6f);albert.at(COPY-.3f).left(HIP).right(TEMPLE).face(DELIGHT).look(HOUSE).head(.02f,0,.05f).over(.1f);
        albert.at(t0("einstein")-.1f).right(WAG).face(SMUG).head(0,.05f,-.05f).over(.4f);albert.at(t0("old",COPY)-.35f).arms(SHRUG).face(BEAM).head(-.02f,0,.07f).over(.45f);
        // six fingers
        int k_=0;
        seated2(SIX-.13f);hush(SIX-.3f,ARCH,EASEL+Y*500);for(auto* p:gods())p->feel(SIX,.4f);
        {int k=0;for(auto* p:gods()){bool l=k==1||k==3;p->at(LAUGHING+.05f*k).left(BELLY.l).right(l?with(AHEAD,POINT):BELLY.r).face(BEAM).head(-.10f,-.25f,0).spine(-.03f).over(.35f);laugh(*p,LAUGHING+.2f,DUMB-.2f,k);k++;}}
k_=0;for(auto* p:{&tiger,&scorpion,&redwoodGod}){p->at(DUMB-.3f).arms(BELLY).face(BEAM).look(HOUSE).head(-.06f).spine(-.02f).over(.1f);p->at(REPAINT+.25f+.1f*k_).arms(DOWN).face(ARCH).look(EASEL+Y*500).head(.02f,-.35f,0).spine(.03f).over(.5f);p->at(LONG-.1f+.12f*k_).face(WORRY).head(.0f,-.35f,0).over(.6f);k_++;}
    }
    static constexpr V EASEL{-2120,420,160};

    // ================================================================ now we're the gods
    static constexpr int SITS[4]={3,0,2,4};                       // june at the redwood's, felix the tiger's, okafor the whale's, ada the bacteria's
    void chorus3(){
        shoot(SEATS-.12f,HUMANS,{{-20,1330,-1600},3700,0,.05f,.05f},{{-250,1560,-1600},2950,0,.05f,.05f});
        shoot(MACHINE-.10f,0,{{1130,890,20},1050,.58f,.10f,.10f},{{1130,900,20},760,.58f,.10f,.10f});
        shoot(CHATBOT-.12f,HJ,{{-110,1300,-2000},2350,.0f,.02f,.05f},{{-150,1090,-2000},1480,.0f,.02f,.05f},SIGN_IRIS);
        shoot(CANT-.12f,HO,{{560,1300,-2000},2350,.0f,.02f,.05f},{{500,1090,-2000},1480,.0f,.02f,.05f},SIGN_IRIS);
        shoot(DECADES-.12f,HF,{{-1080,1300,-1450},2350,-.06f,.02f,.05f},{{-1280,1230,-1450},1480,-.06f,.02f,.05f},SIGN_IRIS);
        shoot(BLUE-.12f,HUMANS,{{0,1600,-900},5600,0,.06f,.07f},{{-60,1760,-900},3400,0,.06f,.07f});
        shoot(BLUE+3.6f,HJ|HO,{{0,1350,-2100},1900,.0f,.02f,.07f},{{-30,1400,-2100},1450,.0f,.02f,.07f});
        shoot(BLUE+6.9f,0,{{1290,1010,-60},2300,-.12f,.10f,.16f},{{1290,1060,-60},1500,-.12f,.10f,.14f});
        Part* h[4]={&june,&felix,&okafor,&ada};
        for(int i=0;i<4;i++){Part& p=*h[i];int k=SITS[i];p.place(SEATS-.13f,chairAt(k),facing_(k));p.feel(SEATS,.3f);p.at(SEATS-.3f).arms(i&1?Arms(HIP):BELLY).face(BEAM).look(HOUSE).head(-.10f,0,i&1?.06f:-.06f).spine(-.03f).hips({0,0,0}).stand().over(.1f);laugh(p,SEATS+.05f,MACHINE,i);}
        // each lays a card on the table; each card turns itself over
        const float at[3]={CHATBOT,CANT,DECADES},yet[3]={YET3A,YET3B,YET3C};Part* who[3]={&june,&okafor,&felix};
        for(int i=0;i<3;i++){Part& p=*who[i];
            p.at(at[i]-.3f).left(PRESENT).right(HIP).face(i==1?SMUG:ARCH).look(HOUSE).head(0,.05f,.05f).spine(0).over(.1f);
            p.at(at[i]+.65f).left(i==1?SHRUG:WAG).right(i==1?SHRUG:HIP).face(SMUG).head(-.02f,0,-.05f).over(.4f);
            p.at(yet[i]-.02f).left(DOWN).face(SHOCK).look(TC+V{V(seat(SITS[i==0?0:i==1?2:1])-TC).x*.55f+430,H+330,-900}).head(.05f,.30f,0).over(.35f);}
        felix.at(t0("bubble",DECADES)-.1f).left(PRESENT).right(SHRUG).head(0,.05f,.06f).over(.35f);felix.at(t0("bet",DECADES)-.1f).arms(FOLD).face(SMUG).head(.02f,0,-.05f).over(.35f);
        for(int i=0;i<4;i++){Part& p=*h[i];p.at(BLUE-.3f).arms(DOWN).face(SHOCK).look({0,1900,300}).head(-.06f).spine(-.03f).over(.1f);p.at(BLUE+2.2f).face(WORRY).look(square(NOW)+Y*200).head(.02f,.2f,0).over(.8f);
            p.at(BLUE+3.3f).arms(DOWN).left(i==0?HEART:DOWN).face(WORRY).look(i==0?HOUSE:square(NOW)+Y*150).head(.02f,i==0?0:.2f,0).spine(0).over(.1f);p.at(BLUE+5.0f).look(square(NOW)+Y*150).head(.03f,.22f,0).over(.8f);}
    }

    // ================================================================ the same two lines, in another voice
    void outro(){
        const float a=TAKES+.05f,b=188.6f,c=192.6f,d=196.4f,e=199.9f;
        shoot(LAST-.12f,0,{{1130,890,0},1150,.50f,.12f,.07f},{{1130,900,0},800,.50f,.12f,.06f});
        shoot(LASTBAG-.12f,0,{{1560,1010,-150},2600,.16f,.06f,.12f},{{1600,1040,-150},1700,.16f,.06f,.12f});
        shoot(a,0,{{0,800,-420},4000,0,.86f,.08f},{{0,800,-420},2850,0,1.02f,.06f});
        shoot(b,HUMANS,{{-20,1260,-1500},3700,0,.16f,.06f},{{-250,1430,-1500},2950,0,.16f,.05f});
        shoot(c,0,{{-60,960,-1150},2700,.0f,.24f,.05f},{{-60,960,-1150},1700,.0f,.24f,.05f});
        shoot(d,HUMANS,{{0,1560,-900},5700,0,.10f,.07f},{{-60,1720,-900},3400,0,.10f,.07f});
        shoot(e,HJ,{{-340,1330,-2150},1250,.0f,.01f,.08f},{{-360,1330,-2150},900,.0f,.01f,.08f});
        shoot(DARK,0,{{900,1100,-400},4300,-.10f,.08f,.10f},{{1250,1180,-300},2300,-.14f,.08f,.10f});
        shoot(WHISPER-.12f,0,{{1150,870,-230},1050,.55f,.10f,.10f},{{1110,890,-150},980,.55f,.10f,.10f});
        Part* h[4]={&june,&felix,&okafor,&ada};const V look[4]={{100,800,-300},{-500,800,-200},{600,800,-500},{900,800,-300}};
        for(int i=0;i<4;i++){Part& p=*h[i];p.place(a-.01f,chairAt(SITS[i]),facing_(SITS[i]));p.at(b-.25f).arms(LEANT).face(EARNEST).look(look[i]).head(.10f).spine(.20f).over(.1f);
            p.at(b+1.0f+.2f*i).left(i&1?LEANT:TEMPLE).right(i&1?TEMPLE:LEANT).face(WORRY).look(look[(i+1)%4]).head(.08f,i&1?.12f:-.12f,.04f).over(.7f);
            p.at(b+2.5f+.15f*i).face(ARCH).look(chairAt(SITS[(i+2)%4])+Y*1250).head(0,i&1?.4f:-.4f,0).spine(.10f).over(.7f);
            p.at(d-.25f).arms(DOWN).face(WORRY).look(square(NOW)+Y*150).head(.03f,.15f,0).spine(.04f).over(.1f);}
        june.at(e-.25f).arms(DOWN).left(HEART).face(WORRY).look(square(NOW)+Y*150).head(.05f,.15f,.03f).spine(0).over(.1f);june.at(e+1.5f).face(SORROW).look(HOUSE).head(.0f,0,.03f).over(1.1f);
    }

    // ================================================================ the state of the board
    Where where(float t)const{
        if(t>BEAVER-.13f&&t<TWOMOVES-.13f)return FIELD;if(t>KNOW-.13f&&t<FIND-.13f)return ROAD;if(t>FIND-.13f&&t<NERVE-.13f)return TOWN;if(t>NERVE-.13f&&t<POWER-.13f)return ROAD;
        if((t>CHIP-.13f&&t<STATUES-.13f)||(t>COPY-.13f&&t<SIX-.13f))return VOID;return TABLE;
    }
    bool marbled(float t)const{return t>STATUES-.1301f&&t<COPY-.1301f;}
    V home(int k)const{float a=ANGLE[k]*deg;return TC+V{985*sinf(a),H+2,-985*cosf(a)};}
    float reach(float t)const{return t<TAMED?0:ss(TAMED+.4f,TAMED+2.0f,t)+ss(BUILT+.2f,SPREAD_+.3f,t)+1.3f*ss(SPREAD_,AINT+.4f,t);}
    float blue(float t)const{return .10f*ss(BLUE+7.f,BLUE+10.f,t)+.12f*ss(LAST,LAST+1.6f,t)+.10f*ss(LASTBAG,LASTBAG+3,t)+.80f*sat((t-TAKES)/(200.6f-TAKES));}
    float power(float t)const{ // the lamps of the house
        if(t<GODS-.12f)return .10f*ss(.4f,3,t)+.12f*ss(GAME-.1f,GAME+.5f,t);
        float p=1;p=mix(p,.5f,ss(NEWGOD,NEWGOD+1.2f,t));p=mix(p,.62f,ss(SIX-.13f,SIX-.12f,t));p=mix(p,.9f,ss(SEATS-.13f,SEATS-.12f,t));p*=1-.55f*ss(BLUE,BLUE+7,t);p*=1-ss(196.2f,199.4f,t);return p;
    }
    float cold(float t)const{return t<BLUE-.13f?0:.62f*ss(BLUE,BLUE+7,t)+.38f*ss(TAKES,200,t);}
    float throneOn(int k,float t)const{float p=power(std::min(t,195.f));return p*(1-ss(0,.15f,t-(192.9f+k*1.05f)));}
    struct Hop {float at;float from,to,high;};
    vector<Hop> hops()const{return {{MOVED,-5,-4,110},{TAMED+.02f,-4,-3,170},{BUILT-.15f,-3,-2,150},{BUILT+.35f,-2,-1,150}};}
    float apeSquare(float t,float& lift)const{float k=START;lift=0;for(auto& h:hops()){float u=(t-h.at)/.42f;if(u>=0)k=mix(h.from,h.to,smooth(sat(u)));lift+=hop(u,h.high);}if(t>SPREAD_-.12f){k=MOONSQ;lift=0;}if(t>SIZE)k=4;return k;}
    void pieces(Mesh& g,float t)const{
        const float shut=ss(193.0f,196.2f,t);
        for(int k=0;k<6;k++){float a=ANGLE[k]*deg,in=enter(t,EVERY+.10f+.11f*k,.75f,.05f)*(1-shut);V o=TC+V{mix(1310.f,985.f,in)*sinf(a),H+(mix(1.f,0.f,in)*4),-mix(1310.f,985.f,in)*cosf(a)};
            if(t<EVERY-.13f)o=TC+V{1310*sinf(a),H,-1310*cosf(a)};Frame f=Frame{o}.turn(Y,-a*.4f+1.2f*shut);
            if(k==0)tigerPiece(g,f,t);else if(k==1)scorpionPiece(g,f,t);else if(k==2)whalePiece(g,f,t);else if(k==3)redwoodPiece(g,f,t);else if(k==4)bacteriaPiece(g,f,t);else poxPiece(g,f,t);}
        // the ape
        const bool held_=(t>ME-.13f&&t<MOVES-.13f)||(t>FORNOW-.13f&&t<SNACK-.13f)||t<ME-.13f,flown=t>AINT-.13f&&t<SIZE;
        if(!held_&&!flown){
            Folk f;f.up=t<TAMED?0:.34f*ss(TAMED+.35f,TAMED+.9f,t)+.36f*ss(BUILT+.25f,BUILT+.9f,t)+.30f*ss(SPREAD_-.4f,SPREAD_-.12f,t);
            float up=t>THEYLOOK-.2f&&t<POX?1.f:0.f,cheer=ss(TAMED+.3f,TAMED+.7f,t)*(1-.92f*ss(LAST+.8f,LAST+2.0f,t));
            f.left=mix(mix(V{26,-70,22},V{-34,-34,48},up),V{46,60,16},cheer);f.right=mix(mix(V{-26,-70,22},V{34,-34,48},up),V{-46,60,16},cheer);
            if(t>THEYLOOK-.2f&&t<POX){f.turn=.35f*sinf((t-THEYLOOK)*1.5f);f.nod=-.16f;}if(t>LAST){f.nod=.06f;f.turn=.75f*ss(LAST+.9f,LAST+1.8f,t);}
            float lift;float k=apeSquare(t,lift);const float away=t>193?ss(193.6f,196.4f,t):0;
            const float shiver=t>SKINNY-.13f&&t<POX-.13f?1.4f*sinf(t*34):0;
            Scope s(g,Frame{square(k,4+lift+(k==4&&t>SIZE?0:0),TRACK+120*away)+X*shiver}.turn(Y,k*STEP*.6f));base(g,Paint(0xc9343f,GLAZE,.2f));folk(g,f);
        }
    }
    float voiceLight(float t)const{return S.mouth(4,t).on;}
    float cubeSquare(float t)const{return NOW+ss(LAST+.55f,LAST+1.35f,t)+ss(LASTBAG+.7f,LASTBAG+1.5f,t);}
    void cube(Mesh& g,float t)const{
        if(t<PIECE-.13f)return;float in=enter(t,PIECE-.05f,1.05f,.03f),k=cubeSquare(t),glow=.45f+.35f*in+1.0f*voiceLight(t)+.5f*(t>MACHINE&&t<CHATBOT)+.35f*ss(BLUE,BLUE+3,t);
        if(t>DARK)glow=.55f+.25f*sinf(t*1.6f);if(t>WHISPER-.1f)glow+=.7f*S.mouth(5,t).on;glow*=1-ss(209.0f,209.1f,t);
        mind(g,Frame{square(k,6+720*(1-in))}.turn(Y,k*STEP+.3f*(1-in)),t,196,glow);
    }
    Frame before(int k,V wide,float yaw=0,V tall={0,0,0})const{if(aspect>1)return Frame{TC+wide}.turn(Y,yaw);V q=seat(k)-TC;return Frame{TC+V{q.x*.78f,H+4,-300}+tall};}
    static float grow(float t,float at){return .15f+.85f*smooth(sat((t-at)/.13f));} // a card flips up out of nothing, never at full size
    // A card that slaps down upright at `at` and turns over at `turn`.
    void card(Mesh& g,int front,int back,Frame at,float mm,float down,float turn,float t,float stand=0)const{
        if(stand>0){Craft c(g);c.cylinder(at.o,120,14,gilt,40,4);c.box(at.o+Y*24.f,{190,30,46},6,gilt);for(int s:{-1,1})g.rod(at.o+V{s*70.f,20,0},at.o+V{s*70.f,stand+10,0},8,gilt,10);at.o+=Y*stand;}
        float u=enter(t,down,.20f,.30f);if(u<=0)return;mm*=grow(t,down);float over=smooth(sat((t-turn)/.42f));
        Frame f=at.turn(X,-1.35f*(1-std::min(u,1.f)));f.o+=Y*(260*(1-std::min(u,1.f))+90*sinf(pi*over));f=f.turn(Y,pi*over);
        art.flat(g,front,f*Frame{{0,0,7}},mm,12);art.flat(g,back,(f*Frame{{0,0,-7}}).turn(Y,pi),mm,12);
    }
    void tableTop(Mesh& g,float t)const{
        const float bp=expf(-3*(S.beat(t)-floorf(S.beat(t))));
        table(g,t,reach(t),t>BLUE?blue(t):0,(t>LAUGHS?bp:.3f)*sat(power(t)*1.4f));
        pieces(g,t);cube(g,t);
        // the fable
        if(t>FABLE-1.f&&t<GODS-.12f){float a=enter(t,FABLE-.10f,.55f,.12f),b=ss(GAME-.15f,GAME+.25f,t);if(a>0)art.flat(g,b<.5f?art.fable:art.versus,Frame{hub()+V{0,6-40*(1-a),260}}.turn(X,-1.45f*(1-a)).turn(Y,pi*b+(b<.5f?0:pi)),b<.5f?1.12f:1.05f,16);}
        // verse 1
        if(t>WHALE-.13f&&t<BACTERIA-.13f){float a=enter(t,t0("brain",WHALE)-.08f,.30f,.2f),b=sat((t-TRUCK+.24f)/.40f),v=std::max(0.f,t-TRUCK-.16f);if(a>0)brain(g,Frame{TC+V{70,H+8,-800}}.turn(Y,.35f),std::max(.01f,a)*235,rgb(0xb8848c),0,t);if(b>0)pickup(g,Frame{TC+V{690,H+6+(aspect>1?1250.f:2000.f)*(1-b*b)+44*fabsf(sinf(v*13))*expf(-v*8),-760}}.turn(Y,.35f)*Frame{{},X*.90f,Y*.90f,Z*.90f});}
        if(t>BACTERIA-.13f&&t<THEYLOOK-.13f){float a=enter(t,t0("winning",BACTERIA)-.05f,.3f,.2f);if(a>0&&aspect<1)art.flat(g,art.champion,Frame{TC+V{1060,H+6-20*(1-a),-880}}.turn(Y,-.12f).turn(X,-1.4f*(1-std::min(1.f,a))),.62f*grow(t,t0("winning",BACTERIA)-.05f),14);
            if(aspect>1)card(g,art.champion,art.champion,Frame{TC+V{1500,H+4,-880}}.turn(Y,-.16f),.70f,t0("winning",BACTERIA)-.05f,1e6f,t,250);}
        if(t>THEYLOOK-.13f&&t<SKINNY-.13f){float a=enter(t,t0("no armor",THEYLOOK)-.08f,.26f,.2f);if(a>0)art.flat(g,art.checklist,Frame{square(-4)+V{aspect>1?400.f:270.f,6,aspect>1?60.f:190.f}}.turn(Y,-.20f).turn(X,-1.4f*(1-std::min(1.f,a))),(aspect>1?.62f:.50f)*grow(t,t0("no armor",THEYLOOK)-.08f),14);}
        // the taunts
        if(t>SNACK-.13f&&t<SAID[0]-.06f)card(g,art.snack,art.answer,before(0,{-560,H+4,-330},0,{235,0,190}),aspect>1?.92f:.56f,t0("no fangs",SNACK)-.02f,1e6f,t,aspect>1?170:150);
        if(t>NOSTING-.13f&&t<SAID[1]-.02f)card(g,art.comeback,art.answer,before(1,{-170,H+4,-500},0,{190,0,60}),aspect>1?.94f:.66f,t0("no shell",NOSTING)-.02f,1e6f,t,aspect>1?270:30);
        if(t>SKY-.13f&&t<SAID[2]-.06f)card(g,art.feet,art.answer,before(3,{400,H+4,-540},0,{330,0,60}),aspect>1?1.05f:.74f,t0("baby",SKY)-.02f,1e6f,t,aspect>1?620:30);
        if(t>BRAINS0-.13f&&t<SAID[3]-.05f)card(g,art.unbeaten,art.answer,before(4,{640,H+4,-420},.05f),aspect>1?.86f:.78f,t0("and i've never")-.02f,1e6f,t,aspect>1?170:30);
        // the three in the chorus
        if(t>LIST1-.13f&&t<TAMED-.13f){const int a[3]={art.claws,art.shell,art.poison},b[3]={art.tools,art.houses,art.medicine};const char* w[3]={"claws","shell","poison"};for(int i=0;i<3;i++)card(g,a[i],b[i],Frame{TC+V{(i-1)*(aspect>1?760.f:560.f),H+6,i==1?1080.f:920.f}}.turn(Y,(1-i)*-.10f),aspect>1?1.06f:.88f,t0(w[i],LIST1)-.10f,YET1B-.10f+.09f*i,t);}
        // fire and corn
        if(t>TAMED-.13f&&t<SPREAD_-.13f){float a=ss(TAMED+.35f,TAMED+.75f,t);if(a>0)campfire(g,square(FIRE+.42f,6,1085),a*1.1f,t);float w=ss(BUILT+.55f,BUILT+1.2f,t);if(w>0)for(int i=0;i<34;i++){Dice d{uint32_t(i*77+5)};d();V o=square(FARMS+(d()-.5f)*1.9f,5,INNER+20+d()*160);if(len(o-square(FARMS))<82)continue;corn(g,o,w*(.8f+.4f*d()),t+i);}}
        // the easel
        if(t>SIX-.13f&&t<SEATS-.13f){
            const float r=t<REPAINT?0:ss(REPAINT,REPAINT+1.5f,t);const float mm=1.06f;const Frame stand=Frame{EASEL-Y*420.f}.turn(Y,.30f);Frame f=stand*Frame{{0,430,0}}.turn(X,-.09f);{
                {Scope q(g,stand);for(int s:{-1,1})g.rod({s*330.f,0,-30},{s*90.f,1620,-190},17,walnut,12);g.rod({0,0,-420},{0,1590,-200},17,walnut,12);}
                Scope s(g,f*Frame{{0,30,0}});Craft c(g);c.box({0,456,-14},{806,974,18},8,gilt);c.box({0,-28,18},{860,26,90},6,walnut);
                art.flat(g,r>.999f?art.easel5:art.easel6,Frame{},mm,6);
                if(r>0&&r<1){ // the picture paints itself again, from the top
                    const auto& q=art.pieces[art.easel5];const float y0=(1-r)*q.h;g.patch(8,8,[&](float u,float v){P p{u*q.w,mix(y0,float(q.h),v)};return Vertex(V{(p.x-q.w*.5f)*mm,p.y*mm,6},Paint(V{1,1,1},PRINT,.86f),art.uv(q,p),Z);});
                    g.rod({-371,y0*mm,10},{371,y0*mm,10},7,Paint(V{.4f,1.2f,2.4f},LAMP,.3f),10);}
            }}
        // our cards, and the answers
        if(t>CHATBOT-.13f&&t<BLUE-.13f){const float at[3]={CHATBOT,CANT,DECADES},yet[3]={YET3A,YET3B,YET3C};const int c[3]={art.chatbot,art.sixer,art.decades};for(int i=0;i<3;i++){V q=seat(SITS[i==0?0:i==1?2:1]);if(t>at[i]-.13f&&t<(i<2?at[i+1]:BLUE)-.13f)card(g,c[i],art.blue,aspect>1?Frame{TC+V{(q.x-TC.x)*.80f+(i==1?500.f:430.f),H+4,i==2?-330.f:-480.f}}:Frame{TC+V{(q.x-TC.x)*.80f+(i<2?390.f:80.f),H+4,-300}},aspect>1?.92f:.68f,at[i]+.10f,yet[i]-.06f,t,aspect>1?290:40);}}
    }
    static void campfire(Mesh& g,V o,float k,float t){for(int i=0;i<4;i++){float a=i*.8f;g.rod(o+V{44*sinf(a),8,44*cosf(a)},o-V{44*sinf(a),-8,44*cosf(a)},8,Paint(0x5a3018,MATTE,.6f),8);}
        for(int i=0;i<13;i++){Dice d{uint32_t(i*53+9)};d();const bool core=i>8;const float a=i*2.4f,far=core?9:24+10*d(),h=((core?74:108)+46*d())*(1+.24f*sinf(t*(7+4*d())+i*1.7f))*k,r=(core?13:16+5*d())*k;V b=o+V{far*sinf(a)*k,10,far*cosf(a)*k};
            g.tube(16,10,[&](float u){float body=powf(1-u,.75f)*(.45f+2.1f*u*expf(-3.f*u*u));return four(b+V{-far*.75f*sinf(a)*u*k+15*k*u*sinf(t*6+u*6+i),h*u,-far*.75f*cosf(a)*u*k+9*k*u*cosf(t*5+u*5+i)},r*body+.2f);},Paint(core?V{3.f,2.2f,.85f}:mix(V{2.4f,.60f,.10f},V{2.7f,1.25f,.25f},d()),LAMP,.3f));}}
    static void corn(Mesh& g,V o,float k,float t){V top=o+V{5*sinf(t*1.4f),118*k,0};g.curve({four(o,2.6f*k),four(mix(o,top,.6f)+X*2.f,2.2f*k),four(top,1.6f*k)},Paint(0xc99a2c,MATTE,.5f),6,5);for(int i=0;i<4;i++)for(int s:{-1,1})g.oval(top-Y*(i*13.f*k)+V{s*5.f*k,0,0},{4.6f*k,8.5f*k,4.6f*k},Paint(0xf0c850,MATTE,.5f),7,5);g.oval(top+Y*(10*k),{4.6f*k,9*k,4.6f*k},Paint(0xf0c850,MATTE,.5f),7,5);}

    // What stands in the room besides the table.
    void things(Mesh& g,float t)const{
        // the rocket
        if(t>AINT-.13f&&t<YET1C-.13f){
            const V from=square(MOONSQ,8),to=MOON+unit(V{-.42f,.86f,.28f})*(MOONR*1.0f);auto way=[&](float k){return mix(from,to,k)+V{-330*sinf(pi*k),420*sinf(pi*k),0};};
            const float u=sat((t-AINT-.12f)/(WALKED-.16f-AINT-.12f)),k=.18f*u+.82f*u*u*u;const V o=way(k),d=unit(way(std::min(1.f,k+.02f))-way(std::max(0.f,k-.02f))+Y*.001f);
            if(t<WALKED-.13f){Frame f;f.y=unit(mix(Y,d,.8f*ss(0,.25f,k)));f.x=unit(cross(f.y,Z));f.z=cross(f.x,f.y);f.o=o;const float s=mix(1.45f,.9f,k);rocket(g,f*Frame{{},X*s,Y*s,Z*s},ss(AINT-.10f,AINT+.05f,t),t);
                // Cotton wool: at every step of the way three lumps that lean on each other, thin at the nozzle, billowing behind; and a skirt that rolls out over the board.
                const size_t puff=g.v.size();Dice e{37};e();
                auto lump=[&](V p,float r,float warm){if(r>1)g.oval(p,{r,r*.92f,r},Paint(mix(V{.90f,.82f,.82f},V{1.f,.86f,.62f},warm),MATTE,.85f),14,10);};
                for(int i=0;i<96;i++){const float q=i/96.f*.985f,age=k-q,grow=.72f+.56f*e(),turn=i*2.4f+e();if(age<=0)continue;
                    const float r=(13+88*ss(0,.16f,age))*grow*(1-ss(.50f,.95f,age));for(int j=0;j<3;j++){float a=turn+j*tau/3;lump(way(q)+V{sinf(a),.25f*sinf(a*2),cosf(a)}*(r*.62f),r*(j?.80f:1.f),expf(-age*26));}}
                for(int i=0;i<22;i++){const float a=i*2.4f,far=(.45f+.55f*e()),out=ss(0,.05f,k),r=(34+40*e())*out*(1-ss(.22f,.60f,k));lump(from+V{sinf(a),0,cosf(a)}*(190*far*sqrtf(out))+Y*(r*.45f),r,.5f*expf(-k*30));}
                for(size_t i=puff;i<g.v.size();i++)g.v[i].uv=Q{0,0,-4,.22f};}
        }
        const bool landed=t>WALKED-.13f;
        if(landed&&t<SEATS){V n=unit(V{-.10f,.93f,.36f}),o=MOON+n*(MOONR*1.0f);Frame f;f.y=n;f.x=unit(cross(f.y,V{0,0,1}));f.x=unit(X-n*dot(X,n));f.z=cross(f.x,f.y);f.o=o;Scope s(g,f*Frame{{},X*1.15f,Y*1.15f,Z*1.15f});Folk m;m.up=1;m.suit=1;const float j=t<YET1C?hop(fmodf(t-WALKED+.2f,1.25f)/1.0f,46):0;m.right={-46,58+6*sinf(t*5),16};m.left={40,-50,20};Scope q(g,Frame{{0,j-32,0}});folk(g,m);}
        if(landed&&t<SEATS){V n=unit(V{-.42f,.86f,.28f});Frame f;f.y=n;f.x=unit(X-n*dot(X,n));f.z=cross(f.x,f.y);f.o=MOON+n*(MOONR*.985f);rocket(g,f*Frame{{},X*.9f,Y*.9f,Z*.9f},0,t);}
        if(landed&&t<SEATS){V n=unit(V{.16f,.92f,.36f}),o=MOON+n*(MOONR*.99f);g.rod(o,o+n*260.f,5,Paint(0xe8e8ea,STEEL,.3f),10);V r=unit(X-n*dot(X,n));g.patch(20,6,[&](float u,float v){return Vertex(o+n*(255.f-v*90)+r*(8+150*u)+Z*(6*sinf(u*6+t*0)),Paint(0xc9343f,CLOTH,.6f),Q{u*150,v*90,0,0},Z);});}
        // AND YET!
        const bool one=t>CH1-.12f&&t<LIST1+.0f,three=(t>YET1C-.13f&&t<mid-.11f)||(t>mid2-.11f&&t<SIZE-.13f),two=(t>CH2-.13f&&t<TAMED2-.13f)||(t>t0("and they ain't",TAMED2)-.13f&&t<WALKED2-.13f)||(t>YET2C-.13f&&t<NEWGOD-.13f),last=t>BLUE-.13f&&t<BLUE+3.6f;
        if(one||two||three||last){
            const float at=one?CH1:three?YET1C:last?BLUE:t<TAMED2?CH2:t<WALKED2?CH2-5:YET2C,a=enter(t,at-.10f,.22f,.35f),b=enter(t,at+(last?.55f:.10f),.22f,.35f);
            const bool tall=aspect<1;const float z=two?-300.f:-620.f,mm=(tall?(two?1.45f:1.02f):two?1.33f:1.42f)*(1+beatPop(t,at,.10f)),y=two?2050.f:tall?2520.f:2080.f;const float xs=tall?(two?640.f:560.f):1560.f;
            const V hue=last?V{1,1,1}*1.25f:V{1,1,1};
            const V A=two?(tall?V{-760,3080,z}:V{-1000,y,z}):V{-xs,y,z},B=two?(tall?V{-760,2350,z}:V{1945,y,z}):V{xs*(tall?1.05f:.98f),y,z};const float yaw=tall||two?0:.10f;
            if(a>.02f)letter(g,last?art.andBlue:art.and_,Frame{A}.turn(Y,yaw),mm*a,hue,last,t);if(b>.02f)letter(g,last?art.yetBlue:art.yet_,Frame{B}.turn(Y,-yaw),mm*b,hue,last,t);
        }
        // the sign that sums it up
        if(t>POWER-.13f&&t<CH2-.13f){float a=enter(t,POWER-.05f,.5f,.12f);const bool tall=aspect<1;art.flat(g,art.power,Frame{{tall?-640.f:-760.f,(tall?2560.f:2040.f)+1700*(1-std::min(1.f,a)),-120}},tall?1.36f:1.62f,30);}
        // the scales
        if(t>SIZE-.13f&&t<BEAVER-.13f){
            Craft c(g);c.spin(PED,{{0,0},{330,0},{340,20},{320,60},{290,90},{276,STAND-62},{300,STAND-32},{330,STAND-20},{330,STAND},{0,STAND}},Paint(0x5e1230,GLAZE,.2f),64);c.band(PED+Y*(STAND-12),328,9,gilt,64,8);c.band(PED+Y*74.f,304,8,gilt,64,8);
            const float tip=.26f*enter(t,SIZE+.25f,.8f,.5f)-.20f*ss(WIRING-.05f,WIRING+1.2f,t);auto p=scales(g,Frame{PED+Y*STAND},tip);const float lit=ss(WIRING-.10f,WIRING+.35f,t);
            brain(g,Frame{p.l+Y*8}.turn(Y,.2f),205,rgb(0x9a7f92),0,t);brain(g,Frame{p.r+Y*8}.turn(Y,-.2f),104,rgb(0xe8a49a),lit,t);
            for(int k:{0,1}){V o=(k?p.r:p.l)-Y*165+Z*150;art.flat(g,k?art.human:art.whale_,Frame{o},.62f,10);}
        }
        if(t>TWOMOVES-.13f&&t<KNOW-.13f){const bool tall=aspect<1;const float x=tall?700:1090,mm=tall?1.02f:1.12f;float a=enter(t,PRED-.10f,.24f,.25f),b=enter(t,STEER-.10f,.24f,.25f);if(a>0)art.flat(g,art.predict,Frame{{-x,(tall?520.f:590.f)*std::min(1.f,a),FRONT-140}}.turn(Y,.14f).turn(X,-1.4f*(1-std::min(1.f,a))),mm,24);if(b>0)art.flat(g,art.steer,Frame{{x,(tall?520.f:590.f)*std::min(1.f,b),FRONT-140}}.turn(Y,-.14f).turn(X,-1.4f*(1-std::min(1.f,b))),mm,24);}
        // the empty chair, and what a slow mind says to a quick one
        if(t>NEWGOD-.13f)chair(g,chairNow(t),(.35f+.65f*voiceLight(t)+.3f*ss(BLUE,BLUE+4,t))*(1-ss(209.f,209.1f,t)));
        if(marbled(t)){
            art.flat(g,art.bubble,Frame{chairAt(2)+V{330,1720,260}}.turn(Z,.02f),1.02f,14);
            for(int i=0;i<26;i++){Dice d{uint32_t(i*91+7)};d();const float a=d()*tau,h=1050+950*d(),r=1250+420*d(),w=(5+4*d())*(i&1?1:-1),u=t*w+a;V o=TC+V{0,h,-900};g.tube(22,6,[&](float v){float q=u-v*.55f*(i&1?1:-1);return four(o+V{r*sinf(q),60*sinf(q*2+i),r*.42f*cosf(q)},7*(1-v)+.2f);},Paint(V{.30f,1.0f,2.3f}*(1.1f),LAMP,.3f));}
        }
    }
    void letter(Mesh& g,int id,Frame at,float mm,V hue,bool cold_,float t)const{ // a sign made of bulbs' light, with depth behind it
        art.flat(g,id,at*Frame{{0,0,-46}},mm*1.0f,14,cold_?V{.04f,.09f,.22f}:V{.32f,.10f,.10f});art.flat(g,id,at,mm,46,hue);
        const float w=art.pieces[id].w*mm;for(int i=0;i<30;i++){float u=(i+.5f)/30;g.oval(at.at({(u-.5f)*w*.96f,-26,30}),{17,17,17},Paint(mix(V{1.9f,1.15f,.42f},V{.3f,1.f,2.2f},cold_?1.f:0.f)*(.35f+.75f*((i+int(floorf(S.beat(t)*2)))%2)),LAMP,.3f),10,8);}
    }

    // ================================================================ down on the board: a paper country
    static void ridge(Mesh& g,float z,float y,float high,float rate,float phase,unsigned hue){ // a hill cut from card, with its pale edge
        auto top=[=](float u){float x=(u-.5f)*11000;return V{x,y+high*sinf(x*rate+phase)+high*.35f*sinf(x*rate*2.3f+phase*2),z};};
        g.patch(120,2,[&](float u,float v){V o=top(u);return Vertex(V{o.x,mix(-60.f,o.y,v),z},Paint(hue,MATTE,.85f),Q{},Z);});g.tube(160,8,[&](float u){return four(top(u)+Z*4.f,13);},Paint(0xf9e8c8,MATTE,.7f));
    }
    static void pine(Mesh& g,V o,float h,unsigned hue){Craft c(g);c.box(o+V{0,-40,0},{h*.07f,130,14},2,Paint(0x6b4428,MATTE,.7f));for(int k=0;k<3;k++){const float w=h*(.50f-.11f*k),y=h*.24f*k,q=h*.50f;V b=o+V{0,y,8.f*k};g.patch(2,8,[&](float u,float v){return Vertex(b+V{(u-.5f)*w*(1-v),v*q,6},Paint(hue,MATTE,.8f).tint(.86f+.14f*k+.10f*v),Q{},Z);});}}
    void country(Mesh& g,float t)const{
        g.patch(2,24,[&](float u,float v){V k=mix(rgb(0xf6b04a),rgb(0xf9e2b0),smooth(sat(v*1.3f)));k=mix(k,rgb(0x8cc8cc),sat(v*1.5f-.6f));return Vertex(V{(u-.5f)*15000,v*7600-200,-3300},Paint(k*.92f,LAMP,.5f),Q{},Z);});
        art.flat(g,art.sun,Frame{{1150,t<SEES?1600.f:1900.f,-3050}}.turn(Z,.05f*t),2.7f,10);
ridge(g,-2700,1500,330,.00086f,.4f,0xe9973c);ridge(g,-2560,1010,300,.00115f,2.1f,0xb99a3c);ridge(g,-2380,560,220,.0014f,4.0f,0x5f9a48);
        for(int i=0;i<34;i++){Dice d{uint32_t(i*61+13)};d();const float x=-4300+i*262.f+110*d.sym(),h=330+210*d(),z=-2330+130*d();pine(g,{x,(i%3==0?250.f:90.f)+120*d(),z},h,i&1?0x1f5a3c:0x2c6e48);}
        g.patch(2,30,[&](float u,float v){return Vertex(V{(u-.5f)*13000,0,-2100+v*6500},Paint(mix(rgb(0x6f8f42),rgb(0x86a552),.5f+.5f*sinf(v*40)),MATTE,.8f),Q{},Y);},false,-1);
    }
    void field(Mesh& g,float t)const{
        country(g,t);Craft c(g);
        if(t<DAMMING-.13f){
            // a stream, and a dam across it
            const float up=-120;for(int k=0;k<3;k++)art.flat(g,art.wave,Frame{{-1700+40*sinf(t*1.6f+k*2),up-60+k*0.f,-40+k*150.f}},1.65f-.0f*k,8,V{1-.05f*k,1-.03f*k,1});
            for(int k=0;k<2;k++)art.flat(g,art.wave,Frame{{1500+40*sinf(t*1.9f+k*2),-210,60+k*150.f}},1.3f,8);
            Dice d{88};d();for(int i=0;i<34;i++){int row=i/9;float y=26+row*58,x=-560+(i%9)*78+(row&1)*36,z=170+50*d.sym();log_(g,{x-120,y+18*d.sym(),z+90*d.sym()},{x+130,y+22*d.sym(),z-60*d.sym()},22+7*d());}
            for(int i=0;i<16;i++){float x=-600+i*52.f;g.curve({four(V{x,240,190},9),four(V{x+30*d.sym(),330,210},6),four(V{x+70*d.sym(),390+50*d(),220},2)},Paint(0x8a5a34,MATTE,.6f),8,6);}
            if(t<SEES-.13f){beaver(g,Frame{{430,0,330}}.turn(Y,-.55f),t,2.35f,1);log_(g,{250,250,520},{560,210,560},24);float a=enter(t,GENES-.12f,.26f,.25f);if(a>0)art.flat(g,art.born,Frame{{aspect>1?-330.f:20.f,(aspect>1?640.f:1190.f)-60*(1-a),60}}.turn(Z,.02f).turn(X,-1.3f*(1-std::min(1.f,a))),aspect>1?1.35f:1.12f,14);
                // the plan it was born with
                const float p=ss(GENES-.1f,GENES+.5f,t);for(int i=0;i<30&&p>0;i++){float u=(i+.5f)/30,a_=u*9+t*1.4f;V o{430,690+u*430*p,330};for(int s:{-1,1})g.oval(o+V{s*96*sinf(a_),0,96*cosf(a_)},{20*p,20*p,20*p},Paint(s>0?0xee6a2a:0x1c8f93,GLAZE,.15f),10,8);if(i%3==1)g.rod(o+V{96*sinf(a_),0,96*cosf(a_)},o-V{96*sinf(a_),0,96*cosf(a_)},6*p+.01f,cream,6);}
            }else{beaver(g,Frame{{-1090,0,260}}.turn(Y,.6f),t,1.35f,1);float a=enter(t,t0("how",FIGURES)-.10f,.24f,.3f);if(a>0){V o{640,1700,200};const float k=std::min(1.f,a)*(aspect>1?1.35f:1.15f);art.flat(g,art.bulb_,Frame{{aspect>1?1180.f:900.f,aspect>1?1090.f:1560.f,150}}.turn(Z,-.08f),k,14,V{1,1,1}*1.25f);art.flat(g,art.learned,Frame{{aspect>1?-420.f:-60.f,aspect>1?1010.f:1690.f,-60}}.turn(Z,.03f),(aspect>1?1.35f:1.05f)*std::min(1.f,a),14);(void)o;}}
        }else if(t<CATCHING-.13f){
            // the same idea, larger
            Paint stone(0xe4d8c0,MATTE,.6f);g.patch(420,72,[&](float u,float v){float a=mix(-.80f,.80f,u);float r=2500-260*(1-v)*0,y=v*1290;float in=330*sq(1-v);V o{(r)*sinf(a),y,-1700+ (r-60)*cosf(a)*.66f+in};float line=(fabsf(sinf(v*pi*8))<.09f||fabsf(sinf(u*pi*20+(int(v*8)&1)*pi*.5f))<.07f)?.80f:.94f+.06f*sinf(floorf(v*8)*7.1f+floorf(u*20+(int(v*8)&1)*.5f)*3.7f);return Vertex(o,stone.tint(line),Q{});},false,1);
            g.patch(90,2,[&](float u,float v){float a=mix(-.80f,.80f,u),r=mix(2500.f,2260.f,v);return Vertex(V{r*sinf(a),1290,-1700+(r-60)*cosf(a)*.66f},stone.tint(1.05f),Q{},Y);},false,1);
            for(int k:{-1,0,1}){const float x=k*(aspect>1?1480.f:760.f),wall=aspect>1?1610*(cosf(asinf(x/2500))-1):0;g.patch(24,40,[&](float u,float v){float q=v,w=mix(170.f,240.f,v);V o{x+(u-.5f)*w*2,1105-1105*q*q,wall+130+520*q*(1.1f-.35f*q)+24*sinf(u*9+v*14-t*16)*(.3f+v)};return Vertex(o,Paint(mix(rgb(0x7fc4dc),rgb(0xf4fbfb),sat(.35f+.5f*sinf(u*21+3*sinf(v*6-t*9))+.5f*v)),GLAZE,.2f),Q{});});g.oval({x,1120,wall+140},{190,46,40},Paint(0x3a3f4a,MATTE,.6f),24,14);}
            for(int k=0;k<3;k++)art.flat(g,art.wave,Frame{{(k-1)*900+50*sinf(t*2.4f+k*2),-130,760+k*170.f}},1.9f,8);
            // and the lights come on
            const float on=ss(t0("rivers")-.1f,t0("rivers")+.5f,t);for(int s:{-1,1})for(int i=0;i<4;i++){V o{s*(1900+i*430.f),0,-500-i*330.f};g.rod(o,o+Y*(1500-i*120.f),16,Paint(0x5a5f6a,STEEL,.4f),10);g.rod(o+V{-170,1380-i*120.f,0},o+V{170,1380-i*120.f,0},11,Paint(0x5a5f6a,STEEL,.4f),8);for(int q:{-1,1})g.oval(o+V{q*150.f,1330-i*120.f,0},{34,40,34},Paint(V{2.2f,1.5f,.5f}*(.08f+on),LAMP,.3f),14,10);}
        }else{
            // panels that turn to face the sun
            const float tip=mix(.15f,.85f,ss(CATCHING-.1f,CATCHING+.9f,t));for(int r=0;r<3;r++)for(int i=0;i<5;i++){V o{-1450+i*760.f+(r&1)*300,330,250-r*620.f};if(r==0&&i<2)continue;g.rod({o.x,0,o.z},o,22,Paint(0x8a8f9a,STEEL,.35f),12);Scope s(g,Frame{o}.turn(Y,.22f).turn(X,-(pi*.5f-tip)));Craft q(g);q.box({0,0,0},{690,430,22},6,Paint(0xd8dce2,STEEL,.3f));
                const float gleam=powf(sat(1-fabsf((t-CATCHING-.5f-.10f*i-.08f*r)*2.4f)),2);for(int a=0;a<6;a++)for(int b=0;b<4;b++)q.box({-285+a*114.f,-154+b*103.f,13},{106,95,6},2,Paint(mix(rgb(0x16336e),rgb(0x9fd0ff),.75f*gleam),GLAZE,.08f));}
        }
    }
    // The drive: a light that hasn't changed yet, and an arm full of wires.
    void road(Mesh& g,float t)const{
        country(g,t);const Frame c=car(t);
        g.patch(40,8,[&](float u,float v){float z=mix(4200.f,-2050.f,u),x=(v-.5f)*2300;V o=V{CARP.x,0,CARP.z}+V{sinf(CARYAW)*z+cosf(CARYAW)*x,3,cosf(CARYAW)*z-sinf(CARYAW)*x};return Vertex(o,Paint(0x4a4452,MATTE,.7f),Q{},Y);},false,1);
        for(int i=0;i<12;i++){float z=fmodf(i*560.f-t*1500+90000,6700.f)-2100;for(int s:{-1,1}){V o=V{CARP.x,6,CARP.z}+V{sinf(CARYAW)*z+cosf(CARYAW)*s*760,0,cosf(CARYAW)*z-sinf(CARYAW)*s*760};Scope q(g,Frame{o}.turn(Y,CARYAW));Craft k(g);k.box({0,0,0},{44,4,270},1,Paint(0xf9e8c8,MATTE,.6f));}}
        convertible(g,c,steering(t),t);
        if(t<FIND-.13f){
            const bool tall=aspect<1;trafficLight(g,{tall?900.f:1330.f,tall?-150.f:-250.f,-520},t<APPEAR-.02f?2:1);
            float a=enter(t,YELLOW-.55f,.30f,.25f);if(a>0)art.flat(g,art.thinks,Frame{c.at({tall?-50.f:-250.f,1130,-120})}.turn(Z,.03f),(tall?2.1f:2.5f)*std::min(1.f,a),14);
        }else{
            // every way the arm could move, and the one she wants
            const V o=c.at({0,1010,-150});const float show=ss(NERVE-.1f,NERVE+.5f,t),pick=ss(PICK-.05f,PICK+.5f,t),win=ss(RIGHTONE-.25f,RIGHTONE+.1f,t);const int n=150;Dice d{303};d();
            for(int i=0;i<n;i++){float u=(i+.5f)/n,a=mix(-1.72f,1.72f,u),r=(t<ZILLION-.13f?.62f:1.f)*(1080+430*d()),q=d(),e=d();float jig=.07f*sinf(t*(5+6*q)+e*9)*(1-pick);V tip=o+V{r*sinf(a+jig)*1.12f,r*cosf(a+jig)*1.0f+60,-120-260*q};V mid=mix(o,tip,.5f)+V{(e-.5f)*190,60*sinf(i*2.f),-60};
                V k=mix(V{1.35f,.42f,.50f},V{.95f,.50f,1.0f},q)*((.42f+.30f*sinf(t*8+i))*show*(1-.86f*pick)+.02f);g.curve({four(o,2.4f),four(mid,2.6f),four(tip,2.6f)},Paint(k,LAMP,.3f),20,5);
                const float s=(26+8*e)*show+.01f;Scope h(g,Frame{tip}.turn(Z,-a+.9f*(e-.5f)+jig*4));Paint glove(mix(rgb(0xf4e6d6),rgb(0x6a5a6a),.8f*pick),MATTE,.5f);g.oval({0,0,0},{s*.72f,s*.78f,s*.40f},glove,10,8);for(int f=0;f<4;f++){float b=(f-1.5f)*.30f,l=s*(q<.4f?.55f:q<.7f?(f<2?1.35f:.5f):1.3f);g.rod({s*.6f*sinf(b),s*.5f,0},{(s*.6f+l*.4f)*sinf(b),s*.5f+l,0},s*.17f,glove,6);}g.rod({s*.5f,0,0},{s*1.05f,s*.45f,0},s*.18f,glove,6);}
            // one gold wire: behind the ear, down the arm, to the hand on the wheel
            if(show>0){const V hand=c.at({-WHEELR*.93f,700,250}),el=c.at({-250,560,30}),sh=c.at({-150,760,-10});V k=V{2.8f,1.75f,.45f}*(.45f*show+.9f*win*(.8f+.2f*sinf(t*18)));g.curve({four(o+Z*70.f,9),four(sh+V{-30,30,70},10),four(el+V{-60,0,70},11),four(hand+V{-20,40,60},12)},Paint(k,LAMP,.3f),40,8);
                if(win>0)for(int i=0;i<3;i++){float u=fmodf(t*1.6f+i/3.f,1.f);V a=u<.33f?mix(o+Z*70.f,sh+V{-30,30,70},u*3):u<.66f?mix(sh+V{-30,30,70},el+V{-60,0,70},u*3-1):mix(el+V{-60,0,70},hand+V{-20,40,60},u*3-2);g.oval(a,{24*win,24*win,24*win},Paint(V{3.f,2.3f,1.f},LAMP,.2f),12,8);}}
        }
    }
    static P corners(float u){static const P way[7]={{182,30},{182,350},{518,350},{518,182},{854,182},{854,640},{1000,655}};float all=0,l[6];for(int i=0;i<6;i++){l[i]=simd_length(way[i+1]-way[i]);all+=l[i];}float s=sat(u)*all;for(int i=0;i<6;i++){if(s<=l[i]||i==5)return simd_mix(way[i],way[i+1],P{s/l[i],s/l[i]});s-=l[i];}return way[6];}
    // The way through the town as a car steers it: the corners rounded off.
    static P street(float u){P p{};for(int i=-3;i<=3;i++)p+=corners(u+i*.0085f);return p/7;}
    void townMap(Mesh& g,float t)const{
        const float mm=2.75f;const auto& q=art.pieces[art.town];g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*16000,v*9000-3000,-420},Paint(0xc96a3a,MATTE,.8f),Q{},Z);});
        Scope s(g,Frame{{0,0,-60}}.turn(X,-.05f));art.flat(g,art.town,Frame{},mm,40);Craft c(g);c.box({0,q.h*mm*.5f,-26},{q.w*mm+90,q.h*mm+90,30},14,walnut);
        const float u=smooth(sat((t-FIND-.30f)/(NERVE-.25f-FIND-.30f)));auto at=[&](float k,float z){P p=street(k);return V{(p.x-q.w*.5f)*mm,p.y*mm,z};};
        for(int k=0;k<4;k++){static const P stub[4][2]={{{182,350},{182,680}},{{518,350},{518,520}},{{854,182},{1100,182}},{{350,350},{350,30}}};V a{(stub[k][0].x-q.w*.5f)*mm,stub[k][0].y*mm,26},b{(stub[k][1].x-q.w*.5f)*mm,stub[k][1].y*mm,26};for(int i=0;i<7;i++)g.oval(mix(a,b,(i+1)/7.f),{15,15,5},Paint(0x9a8a78,MATTE,.6f),12,8);}
        g.tube(160,10,[&](float k){return four(at(k*u,28),17);},Paint(V{2.3f,.95f,.25f},LAMP,.3f));
        V p=at(u,46),d=unit(at(std::min(1.f,u+.014f),46)-at(std::max(0.f,u-.014f),46)+X*.0001f);Frame f;f.y=Z;f.z=unit(V{d.x,d.y,0});f.x=cross(f.y,f.z);f.o=p;{Scope w(g,f*Frame{{},X*.23f,Y*.23f,Z*.23f});convertible(g,Frame{{0,-140,0}},0,t);g.oval({0,760,-60},{150,170,150},Paint(0x2a1a1c,MATTE,.5f),20,14);}
        const float fly=ss(AIRPORT-.15f,AIRPORT+1.3f,t);if(t>AIRPORT-.2f)art.flat(g,art.plane,Frame{{mix(560.f,1050.f,fly),mix(1750.f,2230.f,fly),130}}.turn(Z,.24f),1.55f*ss(AIRPORT-.2f,AIRPORT,t)+.001f,16);
    }
    // Nowhere in particular: a dark floor, and the new player's own light.
    void nowhere(Mesh& g,float t)const{
        g.patch(2,20,[&](float u,float v){return Vertex(V{(u-.5f)*26000,v*11000-200,-6400},Paint(mix(V{.030f,.075f,.16f},V{.006f,.010f,.026f},sat(v*2.2f)),LAMP,.5f),Q{},Z);});stars(g,t,.35f,-6200);
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*26000,0,-6400+v*13000},Paint(V{.020f,.026f,.042f},GLAZE,.14f),Q{},Y);},false,-1);
        for(int i=-9;i<=9;i++){g.rod({i*700.f,2,-6300},{i*700.f,2,3000},2.2f,Paint(V{.05f,.16f,.34f},LAMP,.4f),5);}for(int i=0;i<13;i++)g.rod({-9000,2,2600-i*700.f},{9000,2,2600-i*700.f},2.2f,Paint(V{.05f,.16f,.34f},LAMP,.4f),5);
        if(t<STATUES-.13f){
            const float y[4]={1910,1442,930,404},x=aspect>1?330:0;for(int i=0;i<4;i++){float a=enter(t,SUMS[i],.24f,.22f);if(a>0)art.flat(g,art.sums[i],Frame{{x,y[i]+(aspect>1?0.f:1420.f),-120}}.turn(X,-1.5f*(1-std::min(1.f,a))),i==3?1.92f:1.86f,24,V{1,1,1}*1.15f);}
        }else if(t<MEMORY-.13f){
            const bool tall=aspect<1;const float c=beatPop(t,COPY-.05f,-.14f),q=beatPop(t,t0("copypaste")+.25f,-.14f);
            for(int k:{0,1}){V o{(k?1:-1)*(tall?390.f:620.f),tall?2260.f:1880.f,-260};const float m=(tall?1.05f:1.35f)*(1+(k?q:c));Craft w(g);w.box(o+V{0,130*m*.77f,-40},{500*m,190*m,110},26,Paint(0x8a97ab,GLAZE,.2f));art.flat(g,k?art.pasteKey:art.copyKey,Frame{o+V{0,0,22}},m,16,V{1,1,1}*1.15f);}
        }else{
            const float up=ss(UPGRADES-.1f,UPGRADES+.5f,t),big=ss(MEMORY,MEMORY+.7f,t),out=ss(MOLD-.02f,MOLD+.35f,t),size=mix(mix(420.f,700.f,big),mix(900.f,1180.f,out),up);
            mind(g,Frame{{0,300,-100}}.turn(Y,.42f+.16f*(t-MEMORY)),t,size,.8f+.5f*out,big*.5f+up*.5f);
            const bool tall=aspect<1;float a=enter(t,MEMORY-.05f,.26f,.2f),b=enter(t,UPGRADES-.05f,.26f,.2f);const float mm=tall?1.55f:1.7f;
            if(t<MOLD-.36f){if(b<=0)art.flat(g,art.memory,Frame{{0,1240,-200}}.turn(X,-1.52f*smooth(sat((t-UPGRADES+.23f)/.18f))),mm*std::min(1.f,a)+.001f,16,V{1,1,1}*1.2f);else art.flat(g,art.upgrade,Frame{{0,1480,-200}},mm*std::min(1.f,b)+.001f,16,V{1,1,1}*1.2f);}
            else{ // the box it came in
                const float f=std::max(0.f,t-MOLD);for(int s=0;s<4;s++){float a_=s*pi*.5f+.42f+.16f*(t-MEMORY);V n{sinf(a_),0,cosf(a_)};float fall=smooth(sat(f/.75f));Frame w=Frame{V{0,270,-100}+n*(500+180.f*fall)}.turn(Y,a_).turn(X,1.52f*fall*fall);Scope q(g,w);for(int i=0;i<3;i++)for(int j=0;j<3;j++){Dice d{uint32_t(s*31+i*7+j)};d();Craft k(g);k.box(V{(i-1)*330.f+30*f*d.sym(),170+j*330.f+0*f,20*f*d.sym()},{322,322,70},10,Paint(mix(rgb(0x8a8f9c),rgb(0x6d7280),d()),MATTE,.6f));}}}
        }
    }

    // ================================================================ the light
    void lamps(){
        const V no{};
        State party{0,.3f,{1.16f,1.00f,.84f},{.55f,.30f,.45f},{1.05f,.46f,.74f},{1.10f,.66f,.30f},{.150f,.122f,.160f},.0000016f,.05f};
        State hushed=party;hushed.key={.10f,.09f,.12f};hushed.cloth={.05f,.03f,.06f};hushed.right={.14f,.08f,.22f};hushed.left={.18f,.12f,.20f};hushed.sky={.040f,.036f,.062f};hushed.haze=.0000040f;
        cue(hushed,-1,.1f);State table_=hushed;table_.key={.62f,.54f,.46f};cue(table_,FABLE-.25f,.7f);cue(party,GODS-.13f,.10f);
        State peer=party;peer.key={.86f,.76f,.66f};peer.cloth={.30f,.18f,.26f};peer.sky={.105f,.090f,.120f};cue(peer,HUSH-.01f,.02f);cue(party,LAUGHS-.11f,.02f);
        State low=party;low.key={.70f,.62f,.60f};low.cloth={.20f,.12f,.20f};low.sky={.085f,.074f,.105f};cue(low,WIND-.01f,.02f);
        State hit=party;hit.key={1.26f,1.08f,.88f};hit.cloth={.75f,.40f,.55f};cue(hit,CH1-.10f,.12f);cue(party,TAMED-.13f,.02f);
        State glowing=party;glowing.key={.66f,.58f,.54f};glowing.sky={.095f,.082f,.105f};cue(glowing,SPREAD_-.13f,.02f);State space=party;space.key={.86f,.78f,.72f};space.sky={.10f,.09f,.13f};cue(space,AINT-.13f,.02f);cue(hit,YET1C-.13f,.02f);
        cue(party,SIZE-.13f,.02f);
        State day=party;day.key={1.22f,1.08f,.88f};day.cloth=no;day.right=no;day.left=no;day.sky={.23f,.22f,.21f};day.haze=0;cue(day,BEAVER-.13f,.02f);cue(party,TWOMOVES-.13f,.02f);cue(day,KNOW-.13f,.02f);
        State dusk=day;dusk.key={.80f,.72f,.70f};dusk.sky={.15f,.14f,.17f};cue(dusk,NERVE-.13f,.02f);
        cue(hit,POWER-.13f,.02f);
        State cool=party;cool.key={.80f,.76f,.78f};cool.cloth={.18f,.12f,.22f};cool.right={.24f,.60f,1.10f};cool.left={.40f,.26f,.20f};cool.sky={.088f,.090f,.130f};cue(cool,NEWGOD-.13f,.9f);
        State void_=cool;void_.key={.92f,.92f,.96f};void_.cloth=no;void_.right={.30f,.75f,1.40f};void_.left={.18f,.30f,.70f};void_.sky={.060f,.072f,.110f};void_.haze=.0000020f;cue(void_,CHIP-.13f,.02f);
        State still=cool;still.key={.84f,.90f,1.0f};still.left={.24f,.34f,.60f};cue(still,STATUES-.13f,.02f);cue(void_,COPY-.13f,.02f);
        State late=party;late.key={1.0f,.90f,.80f};late.cloth={.34f,.22f,.32f};late.right={.34f,.56f,1.0f};late.sky={.120f,.108f,.140f};cue(late,SIX-.13f,.02f);
        State chill=cool;chill.key={.52f,.56f,.66f};chill.cloth={.06f,.10f,.20f};chill.left={.16f,.26f,.50f};chill.sky={.055f,.066f,.105f};cue(chill,BLUE-.05f,2.6f);
        State colder=chill;colder.key={.36f,.42f,.54f};colder.sky={.042f,.054f,.092f};colder.cloth={.03f,.06f,.12f};cue(colder,TAKES,8);
        State dark=colder;dark.key={.06f,.09f,.14f};dark.cloth=no;dark.left={.03f,.07f,.16f};dark.right={.16f,.46f,.95f};dark.sky={.016f,.022f,.040f};dark.haze=.0000030f;cue(dark,DARK-.01f,.02f);
        State end=dark;end.key=no;end.right=no;end.left=no;end.sky={.002f,.002f,.003f};end.haze=0;cue(end,209.0f,.12f);
    }
    Light light(float t,const Lens& lens)override{
        Rig r;State s=state(t);const View& v=view(shot(t));const Where w=where(t);V c=lens.target;
        const float span=std::clamp((aspect>1?v.width:v.width*1.6f)*.85f,1700.f,5600.f);
        auto lit=[](V q){return q.x+q.y+q.z>.004f;};
        r.follow({-2100,5200,6400},{c.x*.8f,900,c.z*.7f},4200,s.key,.0f,s.spill,span);
        if(w==TABLE){
            if(lit(s.cloth))r.spot({0,3300,900},{0,1700,-3500},70,20,s.cloth,0,0,.6f,.05f);
            if(lit(s.right))r.spot({3700,3500,-1500},{200,1000,-900},34,16,s.right,4200,.25f,.2f);
            if(lit(s.left))r.spot({-3700,3500,-1500},{-200,1000,-900},34,16,s.left,4200,.25f,.2f);
            if(t>PIECE-.1f){const float k=(.35f+.55f*ss(BLUE,BLUE+4,t)+.6f*voiceLight(t))*(1-ss(209.f,209.1f,t));V o=square(cubeSquare(t),240);r.spot(o,o+V{-900,120,-200},88,2,V{.25f,.80f,1.75f}*k,900,.05f,.5f,.3f);r.spot(o+Y*60,o+V{0,-10,0}-Y*300,80,8,V{.25f,.80f,1.75f}*(k*.5f),500,.0f,.5f,.3f);}
            if(t>TAKES)r.spot(hub()+Y*200.f,hub()+V{0,900,-900},86,4,V{.22f,.62f,1.35f}*(.75f*sat(blue(t))*(1-ss(DARK-.02f,DARK,t))),1500,.08f,.6f,.3f);
            if(t>TAMED&&t<SPREAD_-.13f){V o=square(FIRE+.42f,140,1085);r.spot(o,o+V{.1f,-60,.1f},86,4,V{2.2f,.85f,.25f}*(.5f*ss(TAMED+.35f,TAMED+.75f,t)*(.9f+.1f*sinf(t*17))),420,0,.6f);}
        }else if(w==VOID){
            r.spot({3600,3300,-1800},{0,900,-200},36,16,s.right,4400,.25f,.2f);r.spot({-3600,3300,-1800},{0,900,-200},36,16,s.left,4400,.25f,.2f);
        }
        r.light.skyRGB=s.sky;r.light.rimRGB=(w==FIELD||w==ROAD||w==TOWN?V{.55f,.42f,.24f}:mix(V{.62f,.34f,.40f},V{.16f,.36f,.70f},sat(cold(t)+(w==VOID))))*sat(s.key.x*1.1f);
        r.air(s.haze,t);
        r.light.exposure*=lampsOut(t);return r.light;
    }

    // ================================================================ the frame
    int cast()const override{return PEOPLE+4;}
    // Standing on an open hand: its foot on the palm, leaning a little with it.
    Frame palm(const Pose& p,int hand)const{const Frame& w=p.bone[hand?WRIST_R:WRIST_L];const V up=unit(mix(Y,-w.y,.45f)),side=unit(cross(up,Z));return Frame{w.at({0,-PALM,84}),side,up,cross(side,up)};}
    static constexpr float PALM=21; // from the wrist's middle to the skin of the palm
    void build(Mesh& g,int n,float t)override{
        const Shot& s=shots[shot(t)];const Where w=where(t);
        if(n<PEOPLE){
            if(!(s.cast&(1<<n)))return;
            const Part* who[PEOPLE]={&tiger,&scorpion,&whaleGod,&redwoodGod,&bacteria,&smallpox,&ape,&june,&felix,&okafor,&ada,&albert};
            const Outfit* wear[PEOPLE]={&TIGERGOD,&SCORPIONGOD,&WHALEGOD,&REDWOODGOD,&BACTERIAGOD,&POXGOD,&APEGOD,&EVERYDAY,&EVERYDAY,&EVERYDAY,&EVERYDAY,&EINSTEIN};
            const Part& p=*who[n];Moment m;m.ground=p.mark(t).at.y;const bool still=marbled(t);const float q=still?STATUES+.2f:t;const size_t from=g.v.size();
            if(n==11){copies(g,t);return;}
            dressed(g,p,*wear[n],q,m,[&](Mesh& o,const Pose& b){
                if(n<7){crown(o,n,b,p.role,still?q:t);collar(o,n,b,p.role);if(n==0)talons(o,b);}
                // the people in the gods' seats have found the gods' crowns
                else if(n<11&&t>SEATS-.14f){static const int which[4]={3,0,2,4};crown(o,which[n-7],b,p.role,t);}
                if(n==6&&((t>ME-.13f&&t<MOVES-.13f)||(t>FORNOW-.13f&&t<SNACK-.13f))){const bool a=t<MOVES;Folk f;f.left={40,34,26};f.right={-40,34,26};if(!a){f.left={26,-66,24};f.right={-26,-66,24};f.glow=ss(BRAIN-.05f,BRAIN+.35f,t);f.nod=-.10f;}Scope q_(o,palm(b,0).turn(Y,.35f)*Frame{{},X*.72f,Y*.72f,Z*.72f});base(o,Paint(0xc9343f,GLAZE,.2f));folk(o,f);}
            });
            if(still)marble(g,from,1);
            return;
        }
        const int k=n-PEOPLE;
        if(w==TABLE){
            if(k==0)tableTop(g,t);
            else if(k==1){const float beat=S.beat(t);cosmos(g,t,power(t),cold(t),t>LAUGHS?beat:0);floor_(g,cold(t));moon(g,MOON,MOONR,.20f*mix(1.f,.35f,cold(t))*mix(1.f,.0f,ss(209.f,209.1f,t))+.02f*(t<209));}
            else if(k==2){for(int i=0;i<7;i++)if(!(i==6&&t>SIX-.13f))throne(g,i,throneOn(i,t),t>LAUGHS?S.beat(t):0);pouffe(g,4);if(t<SEATS-.13f){pouffe(g,5);if(t>GODS-.13f&&!(t>LIST1&&t<TAMED))plates(g);}}
            else things(g,t);
        }else if(k==0){if(w==FIELD)field(g,t);else if(w==ROAD)road(g,t);else if(w==TOWN)townMap(g,t);else nowhere(g,t);}
    }
    // One clever man, and then a hall full of him.
    void copies(Mesh& g,float t)const{
        Mesh one;dressed(one,albert,EINSTEIN,t,Moment{},[&](Mesh& o,const Pose& b){mane(o,b,FELIX);});
        const float paste=t0("copypaste")+.30f;
        static const V at[13]={{0,0,0},{-760,0,-160},{760,0,-160},{-380,0,-900},{380,0,-900},{-1140,0,-980},{1140,0,-980},{-1520,0,-300},{1520,0,-300},{0,0,-1700},{-760,0,-1760},{760,0,-1760},{-1520,0,-1820}};
        const uint32_t n0=uint32_t(one.v.size());
        for(int i=0;i<13;i++){const float when=i==0?-1:paste-.05f+(i<3?0.f:i<7?.42f:i<9?.80f:1.05f),a=i==0?1.f:std::min(1.f,enter(t,when,.16f,.2f));
            const uint32_t b=uint32_t(g.v.size());g.v.reserve(b+n0);for(uint32_t j=0;j<n0;j++){auto v=one.v[j];V p=v.p.xyz;v.p.xyz=at[i]+p*std::max(a,.0005f);g.v.push_back(v);}
            for(auto q:one.tri)g.tri.push_back(b+q);}
    }
};
} // namespace jf::numbers
