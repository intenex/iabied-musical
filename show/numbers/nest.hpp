#pragma once
// No. 06, Correct Nest: the book's parable of the birds who can only feel at home in a nest with a prime number of stones,
// as a stop-motion feature at night. Two of them lie on a hill and argue about whether everyone clever, everywhere, must
// want what they want. nest-art.hpp: every word and drawing. nest-sets.hpp: the places. bird.hpp, plush.hpp: who lives there.
// This file: the shots, the playing and the light. Cues hang on sung words, never on bare seconds.
#include "nest-sets.hpp"
#include "staged.hpp"

namespace jf::numbers {
const Plumage KIN[6]={
    {.breast=0xd9b04a,.belly=0xf4e6bd,.back=0x5a6a4a,.wing=0x4a5a40,.tip=0xc9d08a,.mask=0xfaf0d2,.crown=0x4a5638,.beak=0xd98a4a,.iris=0x7a9a4a,.leg=0xb0804a,.crest=.8f,.scarf=1,.wool=0x3f7f86},
    {.breast=0x9fc0d8,.belly=0xeaf2f4,.back=0x4a5a86,.wing=0x3f4c78,.tip=0xb8d8e8,.mask=0xf6faf6,.crown=0x3a4670,.beak=0xe0b060,.iris=0x5a8ac0,.leg=0x9a8aa0,.crest=1.1f},
    {.breast=0xc97a6a,.belly=0xf2d8c8,.back=0x6a4450,.wing=0x5a3a4a,.tip=0xe0a88a,.mask=0xfbe8dc,.crown=0x5c3644,.beak=0xe6b050,.iris=0xb0603a,.leg=0xa87860,.crest=1.f,.scarf=1,.wool=0xe2c36a,.stout=1.06f},
    {.breast=0x8fb59a,.belly=0xeef0da,.back=0x3a5f5a,.wing=0x30524e,.tip=0xc0dcc0,.mask=0xf8f6e6,.crown=0x2c4c48,.beak=0xe09a5a,.iris=0x4a9a7a,.leg=0xa08a60,.crest=.9f,.scarf=2},
    {.breast=0xc3a5d0,.belly=0xf3e6f2,.back=0x5a4a7c,.wing=0x4c3f6c,.tip=0xe0c4e4,.mask=0xfcf2f8,.crown=0x443862,.beak=0xe8b86a,.iris=0x8a6ac0,.leg=0xa88a90,.crest=1.2f},
    {.breast=0xe0a060,.belly=0xf7e6c8,.back=0x7a5638,.wing=0x68482e,.tip=0xf0cc90,.mask=0xfdf2dc,.crown=0x5c4028,.beak=0xd97a4a,.iris=0xa06a2a,.leg=0xb08050,.crest=.7f,.scarf=1,.wool=0x6a4a9a,.stout=1.04f}};
const Arm SPREAD{{.94f,.16f,.02f},{.97f,.20f,.02f},{.05f,.98f,-.10f},{.10f,-.30f,-.95f},SPRAY};    // wings out, gliding
const Arm ASIDE{{.34f,-.76f,.16f},{.30f,-.90f,.32f},{.40f,.62f,.40f},{.40f,-.30f,-.85f},RELAX};     // leaning on the grass
const Arm SKYWARD{{.30f,.62f,.62f},{.22f,.72f,.62f},{.12f,.62f,-.70f},{.85f,-.45f,-.10f},POINT};     // look, up there
const Arm READING{{.02f,-.36f,.58f},{-.30f,.34f,.88f},{.30f,-.80f,.50f},{.78f,-.60f,-.10f},FLAT};    // under a book, or a slate
const Arm SLATE_UP{{.09f,-.36f,.58f},{-.12f,.34f,.92f},{.30f,-.80f,.50f},{.78f,-.60f,-.10f},FLAT};   // a slate held up by its two sides
const Arm UNDER{{.07f,-.72f,.52f},{-.20f,.30f,.92f},{.30f,-.80f,.50f},{.78f,-.60f,-.10f},FLAT};      // the same slate, waiting: low, its blank side out
const Arm TURNING{{.22f,-.38f,.90f},{-.02f,.26f,.96f},{.30f,-.84f,.44f},{.70f,-.70f,-.10f},FLAT};    // held away from the belly while it turns over
const Arm HANGING{{.40f,-.74f,.20f},{.10f,-.98f,.16f},{1,0,0},{.60f,-.30f,-.75f},GRIP};              // in one hand, beside the leg

struct Correct:NestSets,Staged {
    enum Who {HE,SHE,OLD,BOY,GIRL,K0,K1,K2,K3,K4,K5,CM,CP,CI,JU,FE,AD,OKA,PEOPLE};
    enum Where {HILL,TALE,ROW,COZY,WORLDS,READER,STARS,PICTURE,ABROAD,SEA,DIAL,FLEET,CREST,LITTLE,FEAST,FORTY,AGES,WIND,POST,AIR,EGGS,SHARP,TRIO,DIALS,ORRERY,GLASSHOUSE,HOME,EARTH,BLUE,BLUEDIAL,SKETCH,PIER,PASSED};
    static constexpr int bit(int w){return 1<<w;}
    static constexpr int PAIR=3;
    vector<Part> who;
    vector<Pair> places; // when, where
    const Fur* furs[3]={&MINT,&PEACH,&IRIS};
    static constexpr float SEEN=.12f;
    static constexpr float PENNANT_X=-700,PENNANT_MM=1.0f; // OUR NEST, over his shoulder
    static constexpr float SLATE_LOW=190;  // how far the foot of a slate hangs below the hands, so the face stays clear
    static constexpr float SMALL=.60f;     // a chick beside its elders
    // ---------------------------------------------------------------- the words it hangs on
    const float ONCE=t0("once"),PEOPLE_=t0("there lived",ONCE),BELIEVED=t0("and the birds"),RIGHT=t0("right",BELIEVED),IF=t0("if it held"),PRIME_=t0("prime",IF),
        TWO=t0("two",IF),NEVER4=t0("never four"),NEVER6=t0("never six"),TOABIRD=t0("to a bird"),FELT=t0("it just felt"),CORRECT_=t0("correct",FELT),
        LYING=t0("lying on"),COUNTING=t0("counting",LYING),EVERY=t0("every one's"),WISER=t0("wiser",EVERY),TWOAND=t0("two and three"),SURELY=t0("surely"),
        OHI=t0("oh i think"),FULL=t0("full",OHI),NEVERC=t0("never counted"),BUILTL=t0("built",NEVERC),ASK=t0("ask them"),ATONCE=t0("at once",ASK),FOURS=t0("four's",ASK),KNOWING=t0("knowing's"),CARING=t0("caring",KNOWING),THEYJUST=t0("they just",KNOWING),
        C1=t0("smart is how you steer"),C2=t0("smart is how you steer",C1+9),C3=t0("smart is how you steer",C2+9),
        BUTLOOK=t0("but look how far"),NINETY=t0("ninetyone",BUTLOOK),TILL=t0("till someone"),SEVENROWS=t0("seven",TILL),THIRTEEN=t0("thirteen",TILL),AGE=t0("every age"),
        CLEVER=t0("two clever birds"),ONEFLIES=t0("one flies off"),ONEHOME=t0("one flies home"),HEARTNOT=t0("smart's not"),AGREE=t0("we agree"),HATCHED=t0("hatched",AGREE),WISDOM=t0("wisdom"),ITSHEART=t0("it's the heart"),
        SEETHAT=t0("see that"),BLUEW=t0("the blue world"),GROWING=t0("they're growing"),ASSMART=t0("as smart as",GROWING),HOPINGT=t0("and they're hoping"),OHLOVE=t0("oh love"),THATSJUST=t0("that's just",OHLOVE),THEIRNEST=t0("their nest is"),CANT=t0("can't they"),IFTHEY=t0("if they knew"),BUTDONT=t0("but they don't"),ONTHEIR=t0("they're on their"),
        FIGURE=t0("do you think"),HOPESO=t0("i hope so",FIGURE);
    float in1(const string& w,float c)const{return t0(w,c);}

    // ---------------------------------------------------------------- where the two of them lie
    // Heads together, feet apart, the way two people watch stars: at an angle to the picture, so nobody could think they stand.
    static constexpr float SPLAY=.62f,HIP_X=425,HIP_Z=-500,TALL_=600;   // how far apart the feet point, where they sit, hip to crown
    static V bank(int k){const float x=k==HE?-HIP_X:HIP_X;return {x,ground(x,HIP_Z),HIP_Z};}
    static V along(int k,float up,float lift=0){const float s=k==HE?1.f:-1.f;V p=bank(k)+V{s*sinf(SPLAY)*up,0,-cosf(SPLAY)*up};p.y=ground(p.x,p.z)+lift;return p;} // a point on the bird, `up` from its hips
    static V nook(){return {0,ground(0,-40),-40};}          // their own nest, at their feet
    V crown(int k)const{return along(k,TALL_*.88f,190);}   // about where a lying bird's face is

    Part& cast_(int k){return who[k];}
    V yonder(int k)const{const V wide[4]={{-1650,0,-300},{1700,0,-340},{-1050,0,-740},{1120,0,-760}},tall[4]={{-2600,0,-300},{2600,0,-340},{-600,0,-1140},{620,0,-1160}};return (aspect>1?wide:tall)[k];} // the neighbours' nests in the first meadow, wholly in or wholly out of the picture
    void at(float t,Where w,int cast,View wide,View tall,float iris=0){shoot(t,cast,wide,tall,iris);places.push_back({t,float(w)});}
    Where where(float t){return Where(int(places[shot(t)].y));}

    // Lying back on the grass, a wing behind the head, the feet in front.
    void lie(int k,float t,const Mood& m,const Arm& l,const Arm& r,V look,V head_={},float blend_=.1f){
        const float s=k==HE?1.f:-1.f;who[k].place(t+.17f,bank(k),-s*SPLAY);
        who[k].at(t).hips({0,-228,0},0,s*.20f,-1.16f).spine(.10f,0,0).kick(0,{44,-112,240}).kick(1,{32,-128,222}).left(l).right(r).face(m).look(look).head(head_.x,head_.y,head_.z).over(blend_);
    }
    // The hilltop from above: `x` leans the picture towards one of them.
    static constexpr float TALL_LIFT=.24f; // in 9:16 the birds lie this much higher (times the picture's width), so the nest at their feet clears the words
    void hill(float t,float wide,float tall,float x=0,float yaw=0,float push=.05f){at(t,HILL,PAIR,{{x,260,-800},wide,yaw,HILL_PITCH,push},{V{x*.4f,280,-800}+V{0,-cosf(HILL_PITCH),sinf(HILL_PITCH)}*(tall*TALL_LIFT),tall,yaw,HILL_PITCH,push});}
    static constexpr float HILL_PITCH=.66f;
    void sit(int k,float t,V o,float yaw,float lean=0){who[k].place(t+.17f,o-Y*(k==BOY||k==GIRL?34.f:0.f),yaw);who[k].at(t).hips({0,-190,0}).spine(lean).kick(0,{40,-82,236}).kick(1,{40,-82,236}).over(.1f);}
    void upright(int k,float t,V o,float yaw){who[k].place(t+.17f,o,yaw);who[k].at(t).hips({0,0,0}).spine(0).stand().arms(DOWN).head(0).shoulders(0,0).over(.1f);}
    static V helmsman(){return {Deck::CREW_X,Deck::Y0,0};}
    float steer(float t)const{return .30f*sinf(t*1.15f)+.12f*sinf(t*2.3f+1);}
    // Both hands on the wheel.
    void grips(int k,float from,float to){
        for(int h:{0,1})who[k].holds.push_back({h,from,to,[=,this](float t){const float q=(h?1.f:-1.f)*1.02f-steer(t);V o=helm()+V{-44,Deck::WHEEL_R*cosf(q),Deck::WHEEL_R*sinf(q)};V up=V{0,sinf(q),-cosf(q)}*(h?1.f:-1.f);return fist(o,up,unit(V{.80f,-.50f,h?-.25f:.25f}),h);},GRIP,.001f,.02f});
        who[k].at(from-.2f).hips({0,0,0}).stand().spine(.04f).arms(HOLDUP).over(.1f);
    }

    Correct(){
        white=art.blank_();
        const Plumage* wears[11]={&HIM,&HER,&ELDER,&HIM,&HER,&KIN[0],&KIN[1],&KIN[2],&KIN[3],&KIN[4],&KIN[5]};
        who.reserve(PEOPLE);
        for(int k=0;k<11;k++){who.emplace_back(ADA,S,-1,1.f+k*1.7f);fledge(who[k],*wears[k]);}
        for(int k=0;k<3;k++){who.emplace_back(ADA,S,-1,2.3f+k*1.9f);fledge(who[CM+k],furs[k]->under);}
        who.emplace_back(JUNE,S,-1,1.f);who.emplace_back(FELIX,S,-1,2.7f);who.emplace_back(ADA,S,-1,4.1f);who.emplace_back(OKAFOR,S,-1,5.3f);
        for(auto& p:who)p.at(-2).arms(DOWN).face(CALM).look({0,700,5000}).over(.1f);
        const float off=-1,sung=float(S.voice("lead")),said=float(S.voice("spoken"));
        who[OLD].singing={P{0,said},P{LYING-1,off}};
        who[HE].singing={P{0,off},P{LYING-1,sung},P{OHI-.6f,off},P{C1-.5f,sung},P{CLEVER-.4f,off},P{C2-.5f,sung},P{OHLOVE-.4f,off},P{CANT-.2f,sung},P{IFTHEY-.2f,off},P{C3-.5f,sung},P{FIGURE-1,said},P{HOPESO-.9f,off}};
        who[SHE].singing={P{0,off},P{OHI-.6f,sung},P{BUTLOOK-1,off},P{CLEVER-.4f,sung},P{SEETHAT-1,off},P{OHLOVE-.4f,sung},P{CANT-.2f,off},P{IFTHEY-.2f,sung},P{FIGURE-1,off},P{HOPESO-.9f,said}};
        intro();verse1();verse2();chorus1();verse3();chorus2();bridge();chorus3();outro();
        settle();std::stable_sort(places.begin(),places.end(),[](Pair a,Pair b){return a.x<b.x;});length=S.duration;
        for(auto& p:who)p.settleCuts(cutting());
    }

    // ================================================================ "Once, around a faraway star…"
    static V tale(){return {0,ground(0,-150),-150};}
    static V bowl(){return {0,ground(0,250),250};}
    static constexpr float BOWL_R=270;
    void intro(){
        at(0,TALE,0,{{0,7600,-400},7600,0,-.02f,0,{0,-5500,0}},{{0,7900,-400},3900,0,-.02f,0,{0,-5700,0}},4);
        at(PEOPLE_-.55f,TALE,bit(OLD)|bit(BOY)|bit(GIRL)|bit(K0)|bit(K1)|bit(K2)|bit(K3),{{0,640,-150},3500,0,.03f,.07f},{{0,700,-150},1750,0,.03f,.07f});
        at(BELIEVED-SEEN,TALE,bit(OLD)|bit(BOY)|bit(GIRL),{{0,520,40},2050,.10f,.06f,.06f},{{0,600,40},1330,.06f,.06f,.06f});
        at(IF-SEEN,TALE,bit(BOY)|bit(GIRL),{{0,330,200},1500,-.05f,.42f,.05f},{{0,420,200},1050,-.03f,.46f,.05f},13);
        at(TWO-.35f,ROW,bit(OLD)|bit(BOY)|bit(GIRL),{{0,470,-60},3500,0,.22f,.03f},{{0,190,20},2100,0,.50f,.03f});
        at(TOABIRD-SEEN,COZY,bit(GIRL),{{0,390,60},1650,-.12f,.10f,.10f},{{0,440,60},1080,-.08f,.10f,.10f});

        Part &o=who[OLD],&b=who[BOY],&g=who[GIRL];
        o.place(-1,tale(),0);b.place(-1,{-520,ground(-520,110),110},.80f);g.place(-1,{520,ground(520,110),110},-.80f);
        const V EYES{0,760,-60},LEFT{-520,450,110},RIGHTC{520,450,110};
        o.at(-1).arms(READING).face(TENDER).look({0,480,300}).head(.10f).spine(.06f).over(.1f);
        o.at(PEOPLE_+.1f).look(LEFT).head(.05f,.12f,.04f).face(DELIGHT).over(.5f);o.at(PEOPLE_+.95f).look(RIGHTC).head(.05f,-.12f,-.04f).over(.5f);
        b.at(-1).left(HEART).right(DOWN).face(DELIGHT).look(EYES).head(-.12f).over(.1f);g.at(-1).left(DOWN).right(HEART).face(HOPE).look(EYES).head(-.12f,0,.06f).over(.1f);
        b.at(PEOPLE_+.8f).face(BEAM).look(RIGHTC).over(.4f);b.at(BELIEVED-.4f).look(EYES).face(HOPE).over(.4f);
        sit(BOY,-.9f,{-520,ground(-520,110),110},.80f,.04f);sit(GIRL,-.9f,{520,ground(520,110),110},-.80f,.04f);
        // The last stone: down, and it's right.
        o.at(BELIEVED-.3f).left(HEART).right(HOLDUP).face(TENDER).look(bowl()+Y*100).head(.14f).spine(.10f).over(.1f);
        o.at(RIGHT-1.15f).spine(.52f).head(.02f).left(DOWN).over(.8f);
        o.holds.push_back({1,RIGHT-.62f,RIGHT+.02f,[=,this](float t){V p=lastStone(t)+V{-10,78,-40};return Frame::look(p,unit(V{.10f,-.72f,.68f}),unit(V{0,.70f,.72f}));},GRIP,.55f,.5f});
        o.at(RIGHT+.25f).spine(.12f).right(OFFER).left(HEART).face(BEAM).look(bowl()+Y*60).head(.10f).over(.8f);
        for(int k:{BOY,GIRL}){who[k].at(BELIEVED-.3f).look(bowl()+Y*70).face(HOPE).head(.02f).over(.1f);who[k].at(RIGHT+.05f).face(BEAM).arms(k==BOY?PAW:HEART).hips({0,-190,0}).shoulders(12,12).over(.35f);who[k].at(IF-.3f).arms(DOWN).look(bowl()+Y*70).face(DELIGHT).head(.16f).hips({0,-190,0}).over(.1f);}
        for(int k=0;k<4;k++){V q=yonder(k)+V{0,0,-350};q.y=ground(q.x,q.z);who[K0+k].place(-1,q,(q.x<0?1:-1)*(k<2?.7f:.35f));who[K0+k].at(-1).left(k&1?CUP:OFFER).right(k&1?OFFER:HEART).face(DELIGHT).look(V{q.x*.86f,80,q.z+420}).head(.10f).over(.1f);who[K0+k].at(PEOPLE_+.25f+.2f*k).look({0,900,2500}).face(BEAM).head(-.02f).right(k&1?DOWN:ALOFT).over(.6f);}
        // Counting: heads turn from nest to nest; at four and at six, three small winces.
        o.place(TWO-.36f,{0,ground(0,-980),-980},0);for(int k:{BOY,GIRL}){const float x=(k==BOY?-1:1)*(aspect<1?305.f:470.f);sit(k,TWO-.6f,{x,ground(x,-860),-860},0,.04f);} // in a tall picture between the strings the sums hang from
        o.at(TWO-.55f).left(HEART).right(PRESENT).face(DELIGHT).look(rowAt(0,aspect<1)).spine(.08f).head(.05f).over(.1f);
        for(int k=0;k<6;k++)for(int b_:{OLD,BOY,GIRL}){auto& q=who[b_].at(rowWhen(k)-.06f+(b_==OLD?0:.10f)).look(rowAt(k,aspect<1)+Y*60).face(k<4?(b_==OLD?DELIGHT:BEAM):b_==OLD?SCOLD:WORRY).over(.28f);if(k==4&&b_==OLD)q.right(WAG);}
        // She settles into a nest of seven. Nobody told her to.
        g.place(TOABIRD-SEEN,{0,ground(0,0)+22,0},.10f);
        g.at(TOABIRD-.3f).hips({0,-150,0}).kick(0,{34,-60,170}).kick(1,{34,-60,170}).arms(DOWN).face(CALM).look({-300,120,500}).head(.10f,.1f,0).spine(.10f).over(.1f);
        g.at(TOABIRD+1.0f).hips({-18,-160,0},-.10f,.10f).look({300,150,500}).head(.08f,-.15f,.05f).face(ARCH).over(.5f);g.at(TOABIRD+1.9f).hips({18,-166,0},.10f,-.10f).over(.5f);
        g.at(TOABIRD+2.8f).hips({0,-172,0}).face(HOPE).look({0,700,2600}).head(-.02f).spine(.02f).over(.6f);
        g.at(FELT+.1f).arms(HEART).face(TENDER).head(-.05f,0,.08f).hips({0,-176,0}).shoulders(10,10).over(.6f);g.at(CORRECT_-.05f).face(BEAM).head(-.10f,0,.10f).hips({0,-180,0}).shoulders(18,18).over(.5f);g.naps.push_back(P{CORRECT_+.02f,CORRECT_+.62f});
    }
    V lastStone(float t)const{V seat_=bowl()+seat(0,5,BOWL_R)+Y*(BOWL_R*.05f);seat_=lastSeat();return mix(V{-70,560,150},seat_,smooth(sat((t-RIGHT+.95f)/.92f)));}
    static V lastSeat(){return bowl()+V{0,stoneR(5,BOWL_R)*.62f+BOWL_R*.05f,-BOWL_R*.58f};}

    // ================================================================ verse one: his
    const V UP{-500,5600,300},YOU{0,0,0};
    void verse1(){
        const float title=CORRECT_+1.02f>LYING-3.1f?LYING-3.05f:CORRECT_+1.02f;TITLE=title;
        at(title,HILL,PAIR,{{0,1330,-700},5600,0,.0f,.05f},{{0,1580,-700},2900,0,.0f,.05f},5);
        hill(LYING-SEEN,2300,1420,0,.03f,.06f);
        hill(COUNTING-.30f,1750,1180,-130,.24f,.05f);
        at(EVERY-SEEN,WORLDS,0,{{0,700,0},6200,.06f,0,.10f,{260,0,0}},{{0,900,0},3500,.05f,0,.08f,{180,0,0}});
        at(WISER-.30f,READER,bit(CM),{{0,430,0},2300,-.16f,.04f,.08f},{{0,520,0},1450,-.10f,.04f,.08f});
        at(TWOAND-SEEN,STARS,0,{{0,700,0},5200,0,0,.04f},{{0,900,0},2700,0,0,.04f});
        at(SURELY-SEEN,PICTURE,0,{{0,560,0},4700,-.05f,.10f,.10f},{{0,800,0},3000,-.05f,.10f,.10f});
        hill(S.end("build them too",SURELY)+.05f,2000,1340,0,-.05f,.05f);
        lie(HE,TITLE-.2f,TENDER,ASIDE,HEART,UP);lie(SHE,TITLE-.2f,TENDER,HEART,ASIDE,UP);
        lie(HE,LYING-.3f,DELIGHT,ASIDE,HEART,UP);lie(SHE,LYING-.3f,TENDER,HEART,ASIDE,UP);
        who[HE].at(LYING+1.1f).look(crown(SHE)).face(TENDER).head(0,.12f,.05f).over(.6f);who[SHE].at(LYING+1.5f).look(crown(HE)).face(DELIGHT).head(0,-.10f,-.05f).over(.6f);
        lie(HE,COUNTING-.5f,DELIGHT,SKYWARD,HEART,UP,{-.06f,0,0});lie(SHE,COUNTING-.5f,TENDER,HEART,ASIDE,UP);
        for(int i=0;i<4;i++)who[HE].at(COUNTING+.1f+i*S.time(4)*0+i*.62f).look(UP+V{i*1500.f-1200,(i&1)*900.f,0}).head(-.06f,-.10f+.08f*i,0).over(.3f);
        // A captain, reading, on a world of its own.
        Part& m=who[CM];sit(CM,WISER-.6f,{0,0,0},.18f,.10f);m.at(WISER-.55f).arms(READING).face(CALM).look({0,330,420}).head(.12f).over(.1f);
        m.at(WISER+1.0f).face(DELIGHT).look({500,900,2200}).head(-.05f,.08f,.06f).over(.5f);
        const float back=S.end("build them too",SURELY);
        lie(HE,back-.2f,BEAM,HEART,ASIDE,UP);lie(SHE,back-.2f,ARCH,ASIDE,HEART,crown(HE),{.02f,-.12f,-.06f});
        who[HE].at(back+1.3f).look(crown(SHE)).face(HOPE).head(0,.12f,.04f).over(.5f);who[SHE].at(back+1.7f).face(SLY).look(UP).head(-.02f,0,-.04f).over(.5f);
    }
    float TITLE=28.7f;

    // ================================================================ verse two: hers
    void verse2(){
        hill(OHI-SEEN,1650,1200,110,-.14f,.05f);
        at(FULL-.12f,WORLDS,0,{{300,900,0},7600,-.08f,0,-.05f,{-300,0,0}},{{100,1000,0},4000,-.06f,0,-.05f,{-200,0,0}});
        at(NEVERC-SEEN,ABROAD,bit(CM)|bit(CP)|bit(CI),{{0,900,-150},4400,.05f,.05f,.07f},{{0,1050,-150},3000,.04f,.05f,.07f});
        at(ASK-SEEN,ABROAD,bit(CM),{{0,560,0},2050,0,.05f,.05f},{{-150,680,0},1720,0,.05f,.05f});
        at(KNOWING-SEEN,ABROAD,bit(CM),{{0,640,0},2350,.02f,.03f,.05f},{{0,820,0},1560,.02f,.03f,.05f});
        hill(S.end("care to count",THEYJUST)+.12f,2050,1340,0,.05f,.05f);
        lie(SHE,OHI-.3f,TENDER,ASIDE,HEART,UP);lie(HE,OHI-.3f,HOPE,HEART,ASIDE,crown(SHE),{0,.12f,.04f});
        who[SHE].at(OHI+.9f).left(OFFER).face(EARNEST).look(UP+X*2500).head(-.04f,.08f,.03f).over(.5f);
        Part &m=who[CM],&p=who[CP],&i=who[CI];
        // Abroad: towers like shells, trees like umbrellas. Nobody has ever wanted a nest.
        upright(CM,NEVERC-.3f,{-120,0,260},.15f);upright(CP,NEVERC-.3f,{-1080,0,-120},.75f);upright(CI,NEVERC-.3f,{1050,0,-160},-.70f);
        m.at(NEVERC-.25f).left(PRESENT).right(HIP).face(DELIGHT).look({500,1300,-700}).head(-.05f,.1f,0).over(.1f);m.at(BUILTL-.1f).left(ALOFT).face(BEAM).look({300,1800,-700}).over(.5f);m.at(BUILTL+1.2f).arms(DOWN).look({0,700,4000}).face(DELIGHT).over(.5f);
        p.at(NEVERC-.25f).arms(HOLDUP).face(EARNEST).look({-600,700,-400}).over(.1f);p.at(BUILTL).arms(ALOFT).face(DELIGHT).look({-600,1600,-600}).head(-.10f).over(.5f);
        i.at(NEVERC-.25f).left(CUP).right(OFFER).face(CALM).look({600,900,-500}).over(.1f);i.at(BUILTL+.3f).left(DOWN).right(VEE).face(BEAM).look({500,1700,-700}).head(-.10f).over(.5f);
        // The question comes down on a string; the answer goes up on a slate. It takes no time at all.
        upright(CM,ASK-.3f,{170,0,-60},-.12f);m.at(ASK-.25f).arms(UNDER).face(CALM).look({0,700,4000}).over(.1f);
        m.at(ASK+.55f).look(QUESTION).face(ARCH).head(0,.12f,.05f).over(.35f);m.at(ATONCE-.36f).arms(TURNING).over(.22f);m.at(ATONCE+.02f).arms(SLATE_UP).look({0,650,4000}).face(SMUG).head(-.05f,0,.05f).over(.30f,.09f);
        m.at(FOURS+.25f).look(QUESTION).head(0,.10f,-.05f).over(.3f);m.at(FOURS+.9f).look({0,650,4000}).face(DELIGHT).head(-.03f).over(.35f);
        upright(CM,KNOWING-.3f,{0,0,-60},0);m.at(KNOWING-.25f).arms(SLATE_UP).face(SMUG).look({0,650,4000}).over(.1f);
        m.at(CARING-.10f).look({700,900,900}).face(ARCH).head(0,.14f,.06f).over(.35f);
        m.at(THEYJUST+.35f).left(HANGING).right(SHRUG).shoulders(26,26).face(DELIGHT).look({0,650,4000}).head(.02f,0,.12f).over(.38f,.08f);m.at(THEYJUST+2.3f).right(DOWN).shoulders(0,0).head(0).over(.6f);
        const float back=S.end("care to count",THEYJUST)+.12f;
        lie(HE,back-.3f,WORRY,ASIDE,HEART,UP);lie(SHE,back-.3f,TENDER,HEART,ASIDE,crown(HE),{0,-.10f,-.05f});
        who[HE].at(back+.9f).look(crown(SHE)).face(ARCH).head(0,.12f,.06f).over(.5f);who[SHE].at(back+1.5f).look(UP).face(DELIGHT).over(.5f);
    }
    const V QUESTION{-520,560,160};

    // ================================================================ the choruses
    struct Turns {float steer,where_,name,build,aim,here,oh,never;};
    Turns turns(float c)const{const float w=in1("where you steer",c),n=in1("call correct",c);return {c,in1("it's not where",c),std::max(w,n-2.6f),in1("and never build",c),in1("aiming where",c),in1("never aiming here",c),in1("oh",c+14),in1("never here",c+18)};}
    static V stance(int k){float x=k==HE?-300.f:300.f;return {x,ground(x,-1060),-1060};}
    void together(float t,const Mood& a,const Mood& b){ // on their feet, on top of the hill
        upright(HE,t,stance(HE),.16f);upright(SHE,t,stance(SHE),-.16f);who[HE].at(t+.05f).left(DOWN).right(HEART).face(a).look({0,900,4000}).over(.1f);who[SHE].at(t+.05f).left(HEART).right(DOWN).face(b).look({0,900,4000}).over(.1f);
    }
    void crew(int k,float t,const Mood& m){upright(k,t,helmsman(),pi*.5f);who[k].at(t+.05f).face(m).look({2600,1300,900}).over(.1f);}
    void chorus1(){
        const Turns c=turns(C1);
        at(c.steer-SEEN,SEA,bit(CM),{{560,1120,0},2750,.52f,.05f,.06f},{{520,1230,0},1650,.60f,.04f,.05f});
        at(c.where_-SEEN,DIAL,bit(CM),{{620,1080,-150},1350,.62f,.16f,.06f},{{450,1110,-200},1300,.64f,.17f,.06f});
        at(in1("they could",C1)-SEEN,SEA,bit(CM),{{300,940,250},1700,.80f,.03f,.05f},{{240,1130,230},1300,.86f,.03f,.05f});
        at(c.build-SEEN,SEA,bit(CM),{{-150,1500,0},6400,.34f,.04f,-.05f,{-500,0,0}},{{0,1900,0},3700,.34f,.04f,-.05f,{-300,0,0}});
        at(in1("they're not aiming",C1)-SEEN,CREST,PAIR,{{0,1120,-1060},3500,0,-.03f,.04f},{{0,1330,-1060},1950,0,-.03f,.04f},6);
        at(in1("they were never",C1)-SEEN,CREST,PAIR,{{0,1120,-1060},1550,.08f,.0f,.05f},{{-20,1210,-1060},1470,.06f,.0f,.05f});
        at(c.oh-SEEN,LITTLE,0,{{0,330,0},4300,0,.09f,.07f},{{0,400,0},2500,0,.09f,.07f});
        at(c.never-SEEN,HILL,PAIR,{{0,830,-700},5200,0,0,.04f},{{0,1300,-700},2700,0,0,.04f},5);
        crew(CM,c.steer-.4f,BEAM);grips(CM,c.steer-SEEN,in1("they could",C1)-SEEN);
        who[CM].at(c.steer+1.1f).look({1500,1500,3000}).face(DELIGHT).head(0,-.10f,.05f).over(.5f);
        const float n=in1("they could",C1);crew(CM,n-.4f,SMUG);who[CM].place(n-SEEN,{150,Deck::Y0,250},.80f);who[CM].at(n-.3f).arms(SLATE_UP).look({1900,1250,2300}).head(-.04f,.0f,.05f).over(.1f);who[CM].at(n+1.7f).face(DELIGHT).look({900,1150,600}).over(.5f);
        crew(CM,c.build-.4f,DELIGHT);grips(CM,c.build-SEEN,in1("they're not aiming",C1)-SEEN);
        const float a=in1("they're not aiming",C1),h=in1("they were never",C1);
        together(a-.4f,HOPE,TENDER);who[HE].at(a+.1f).left(ALOFT).look({1500,2600,-5200}).face(HOPE).head(-.10f,.2f,0).over(.5f);who[SHE].at(a+.9f).look({2200,2500,-5200}).head(-.06f,-.2f,0).over(.6f);
        together(h-.4f,WORRY,TENDER);who[HE].at(h+.3f).look({-300,900,3000}).head(.05f,-.08f,.05f).over(.5f);who[SHE].at(h+.6f).look(stance(HE)+Y*930).head(0,-.10f,-.04f).right(OFFER).over(.5f);
        lie(HE,c.never-.3f,WORRY,ASIDE,HEART,UP);lie(SHE,c.never-.3f,TENDER,HEART,ASIDE,UP);
        for(float t:{a,h})for(int k:{HE,SHE}){who[k].feel(t-.1f,.35f);}who[HE].feel(c.oh,0);who[SHE].feel(c.oh,0);
    }
    void chorus2(){
        const Turns c=turns(C2);const float w=c.where_,n=in1("they could",C2),a=in1("they're not aiming",C2),h=in1("they were never",C2);
        for(int k=0;k<3;k++){at(c.steer-SEEN+k*(w-c.steer)/3,SEA,bit(CM+k),{{430,1190,0},1500,k==1?.76f:.72f,.03f,.05f},{{330,1210,0},1080,k==1?.82f:.80f,.03f,.05f});}
        at(w-SEEN,DIALS,0,{{0,0,0},2500,0,.02f,.05f},{{0,0,0},1080,0,.02f,.05f});
        at(n-SEEN,TRIO,bit(CM)|bit(CP)|bit(CI),{{0,560,0},2750,0,.03f,.05f},{{0,700,0},2300,0,.03f,.05f});
        at(c.build-SEEN,FLEET,bit(CM)|bit(CP)|bit(CI),{{0,1400,-1800},9800,.10f,.07f,-.04f,{300,0,0}},{{100,2150,-1800},6900,.10f,.07f,-.04f,{200,0,0}},4);
        at(a-SEEN,CREST,PAIR,{{0,1250,-1060},4300,0,-.03f,.05f},{{0,1500,-1060},2400,0,-.03f,.05f},6);
        at(h-SEEN,CREST,PAIR,{{0,1120,-1060},1650,-.08f,0,.05f},{{-20,1210,-1060},1470,-.06f,0,.05f});
        at(c.oh-SEEN,LITTLE,0,{{0,380,0},4900,.05f,.09f,-.05f},{{0,460,0},2800,.05f,.09f,-.05f});
        at(c.never-SEEN,HILL,PAIR,{{0,870,-700},5400,0,0,.04f},{{0,1350,-700},2800,0,0,.04f},5);
        const Mood* m[3]={&BEAM,&DELIGHT,&SMUG};
        for(int k=0;k<3;k++){const float t=c.steer-SEEN+k*(w-c.steer)/3;crew(CM+k,t-.3f,*m[k]);grips(CM+k,t,t+(w-c.steer)/3);who[CM+k].at(t+.12f).look({1700,1300,2200}).head(-.04f,-.04f,.07f*(k-1)).over(.3f);}
        for(int k=0;k<3;k++){upright(CM+k,n-.4f,{(k-1)*(790.f),0,k==1?0.f:-60.f},-(k-1)*.18f);who[CM+k].at(n-.3f).arms(UNDER).face(ARCH).look({0,700,4000}).over(.1f);
            who[CM+k].at(n-.06f+.16f*k).arms(TURNING).over(.22f);who[CM+k].at(n+.30f+.16f*k).arms(SLATE_UP).face(SMUG).head(-.05f,0,(k-1)*.05f).over(.34f,.09f);who[CM+k].at(n+1.7f).look({(k==1?700.f:0.f),650,300}).face(DELIGHT).over(.4f);}
        for(int k=0;k<3;k++){crew(CM+k,c.build-.4f,*m[k]);grips(CM+k,c.build-SEEN,a-SEEN);}
        together(a-.4f,HOPE,HOPE);together(h-.4f,TENDER,TENDER);
        who[HE].at(a+.2f).arms(OFFER).look({0,900,4000}).face(DELIGHT).over(.5f);who[SHE].at(a+.3f).arms(OFFER).face(DELIGHT).over(.5f);who[HE].at(a+1.7f).look({-1500,2600,-5200}).head(-.10f,-.2f,0).over(.6f);
        who[HE].at(h+.4f).look(stance(SHE)+Y*900).head(0,.10f,.04f).left(OFFER).over(.5f);who[SHE].at(h+.5f).look(stance(HE)+Y*930).head(0,-.10f,-.04f).right(OFFER).over(.5f);
        for(int k:{HE,SHE}){who[k].feel(a-.1f,.6f);who[k].feel(c.oh,0);}
        lie(HE,c.never-.3f,WORRY,HEART,ASIDE,UP);lie(SHE,c.never-.3f,TENDER,HEART,ASIDE,UP);
    }
    void chorus3(){
        const Turns c=turns(C3);const float n=in1("it could know",C3),a=in1("it's not aiming",C3),h=in1("it was never",C3);
        at(c.steer-SEEN,BLUE,0,{{500,1120,0},2900,.52f,.05f,.06f},{{500,1230,0},1750,.60f,.04f,.05f});
        at(c.where_-SEEN,BLUEDIAL,0,{{690,1070,-200},1150,.62f,.18f,.06f},{{625,1070,-290},880,.66f,.20f,.06f});
        at(n-SEEN,SKETCH,0,{{500,2020,0},5600,.24f,.02f,.05f},{{620,2150,0},3500,.24f,.02f,.05f});
        at(c.build-SEEN,SKETCH,0,{{300,2020,0},6200,.24f,.02f,-.06f,{-500,0,0}},{{420,2150,0},3800,.24f,.02f,-.06f,{-300,0,0}});
        at(a-SEEN,PIER,bit(JU)|bit(FE)|bit(AD)|bit(OKA),{{0,960,-900},6000,0,.05f,.03f},{{0,1100,-900},3300,0,.05f,.03f},5);
        at(h-SEEN,PIER,bit(JU)|bit(FE)|bit(AD)|bit(OKA),{{110,1150,-900},3150,.06f,.02f,.05f},{{0,1200,-900},2050,.04f,.02f,.05f});
        at(c.oh-SEEN,PASSED,0,{{0,60,0},5600,0,.03f,-.05f},{{0,150,0},3300,0,.03f,-.05f});
        at(c.never-SEEN,HILL,PAIR,{{0,900,-700},5200,0,0,.04f},{{0,1400,-700},2700,0,0,.04f},5);
        // On the pier: lamps lit, arms up. It goes by.
        const V m[4]={{-560,0,-820},{560,0,-840},{-60,0,-640},{1250,0,-900}};
        for(int k=0;k<4;k++)for(float t:{a,h}){Part& p=who[JU+k];p.place(t-SEEN,m[k],-.06f*(m[k].x/560));p.at(t-.3f).arms(DOWN).stand().face(k==2?BEAM:HOPE).look({-2600,900,2600}).head(0).spine(0).over(.1f);}
        who[JU].at(a-.29f).left(ALOFT).right(HEART).over(.1f);who[FE].at(a-.29f).left(DOWN).right(VEE).over(.1f);who[AD].at(a-.29f).arms(VEE).over(.1f);who[OKA].at(a-.29f).left(ALOFT).right(DOWN).over(.1f);
        for(int k=0;k<4;k++){who[JU+k].at(a+1.1f).look({600,900,2600}).over(.7f);who[JU+k].at(a+2.2f).look({3600,900,2600}).face(WORRY).over(.6f);}
        for(int k=0;k<4;k++){who[JU+k].at(h-.29f).arms(DOWN).look({3600,1000,2600}).face(WORRY).head(0,.08f,0).over(.1f);}
        who[AD].at(h-.28f).left(DOWN).right(PAW).over(.1f);who[JU].at(h+.5f).look(m[2]+Y*900).left(OFFER).face(TENDER).head(.05f,.12f,.04f).over(.7f);who[FE].at(h+.3f).right(HEART).face(SORROW).over(.7f);who[OKA].at(h+.6f).left(HEART).head(.05f,.1f,0).over(.7f);who[AD].at(h+1.3f).look(m[0]+Y*1250).face(WORRY).head(-.05f,-.15f,.05f).over(.5f);
        lie(HE,c.never-.3f,WORRY,ASIDE,HEART,UP+X*2200);lie(SHE,c.never-.3f,WORRY,HEART,ASIDE,UP+X*2200);
    }

    // ================================================================ verse three
    static V corner(int r,int c){return {(c-6)*265.f,0,(r-3)*265.f};}
    void verse3(){
        hill(BUTLOOK-SEEN,2050,1360,-60,.06f,.05f);
        at(NINETY-.30f,FEAST,0xFC0>>1|bit(OLD),{{0,640,-200},4300,0,.12f,.05f},{{0,820,-200},2350,0,.14f,.05f});
        at(TILL-SEEN,FORTY,0,{{0,130,60},4500,0,.80f,.03f},{{0,560,0},3750,0,.92f,.03f},5);
        at(S.end("wall to wall",TILL)-.06f,FEAST,0xFC0>>1|bit(OLD),{{0,640,-250},3300,.05f,.05f,.05f},{{0,760,-250},1850,.04f,.05f,.05f});
        at(AGE-SEEN,AGES,0,{{0,560,0},4700,.0f,.24f,.04f,{180,0,0}},{{0,640,0},2500,0,.46f,.04f});
        at(CLEVER-SEEN,WIND,bit(K0)|bit(K1),{{0,820,-40},3200,0,.02f,.05f},{{0,1060,-40},2250,0,.02f,.05f});
        at(ONEFLIES-SEEN,AIR,bit(K0)|bit(K1),{{0,2500,0},5200,.0f,.52f,.04f},{{0,2350,0},3500,0,.60f,.04f},4);
        hill(HEARTNOT-SEEN,1650,1200,110,-.12f,.05f);
        at(AGREE-SEEN,EGGS,0,{{0,250,0},2300,0,.04f,.07f},{{0,270,0},1620,0,.04f,.07f});
        at(WISDOM-SEEN,SHARP,0,{{0,235,0},2500,.05f,.20f,.02f},{{0,560,0},1500,.05f,.22f,.02f},30);
        hill(ITSHEART-.10f,1750,1300,0,-.02f,.06f);
        lie(HE,BUTLOOK-.3f,DELIGHT,OFFER,ASIDE,crown(SHE),{0,.10f,.04f});lie(SHE,BUTLOOK-.3f,TENDER,HEART,ASIDE,crown(HE),{0,-.10f,-.04f});
        // The day everyone was wrong together.
        const V ring[7]={{-1500,0,-240},{-980,0,-760},{-360,0,-980},{360,0,-980},{980,0,-760},{1500,0,-240},{0,0,-1080}};
        const int folk[7]={K0,K1,K2,K3,K4,K5,OLD};const float gasp=S.end("wall to wall",TILL);
        for(int k=0;k<7;k++){V q=ring[k];if(k==6)q={-760,0,300};q.y=ground(q.x,q.z);Part& p=who[folk[k]];const float yaw=k==6?.9f:atan2f(-q.x,700.f-q.z)*.8f;
            p.place(NINETY-.42f,q,yaw);p.at(NINETY-.6f).stand().hips({0,0,0}).spine(0).arms(k%3==0?VEE:k%3==1?ALOFT:WELCOME).face(k&1?BEAM:DELIGHT).look({0,500,0}).head(-.03f).over(.1f);p.feel(NINETY-.3f,1);p.feel(gasp-.2f,0);
            p.place(gasp-.18f,q,yaw);p.at(gasp-.4f).arms(k%2?DOWN:HIP).face(DELIGHT).look({0,250,0}).over(.1f);p.at(gasp+.12f+.05f*k).arms(k%3==0?PAW:k%3==1?STOPIT:HEART).face(SHOCK).head(-.08f).shoulders(18,18).over(.28f,.10f);p.at(gasp+1.0f+.08f*k).face(k%2?WORRY:ARCH).look(k<3?V{900,800,-500}:V{-900,800,-500}).head(.04f,0,(k%2?.08f:-.08f)).shoulders(0,0).over(.45f);}
        // Two clever birds, one wind.
        upright(K0,CLEVER-.4f,{-640,ground(-640,0),0},.42f);upright(K1,CLEVER-.4f,{640,ground(640,0),0},-.42f);
        for(int k:{0,1}){Part& p=who[K0+k];const float s=k?-1.f:1.f;
            p.at(CLEVER-.3f).left(k?CARD:SKYWARD).right(k?SKYWARD:CARD).face(EARNEST).look({0,1900,-200}).head(-.10f,0,0).over(.1f);
            const float same=t0("the winds the same",CLEVER);p.at(same-.1f).left(k?CARD:DOWN).right(k?DOWN:CARD).look({k?-640.f:640.f,900,0}).face(DELIGHT).head(0,s*.05f,s*.05f).over(.45f);p.at(t0("and still",CLEVER)).look({0,800,4000}).face(ARCH).head(0,0,-s*.06f).over(.45f);
            // and up: wings out, one to the river, one home
            p.at(ONEFLIES-.4f).arms(SPREAD).hips({0,0,0},0,0,1.22f).kick(0,{0,-60,-262}).kick(1,{0,-60,-262}).head(-.55f).spine(-.10f).face(DELIGHT).look({0,2600,-9000}).over(.1f);
            p.rides.push_back({ONEFLIES-SEEN,HEARTNOT-SEEN,[=,this](float t){const float u=std::max(0.f,t-ONEFLIES+.1f),v=std::max(0.f,t-(k?ONEHOME-.35f:ONEFLIES+.25f));return V{s*(-430.f)-s*(aspect<1?90.f:260.f)*v*v*1.05f*(k?1.3f:1.f),2250+60*sinf(t*2.1f+k*2),200-520*u};},0.f,[=,this](float t){const float v=sat((t-(k?ONEHOME-.35f:ONEFLIES+.25f))/1.4f);return pi+s*.62f*smooth(v);}});}
        lie(SHE,HEARTNOT-.3f,TENDER,ASIDE,HEART,crown(HE),{0,-.10f,-.03f});lie(HE,HEARTNOT-.3f,HOPE,HEART,ASIDE,crown(SHE),{0,.10f,.03f});
        // It's the heart that picks the side: her wing on his chest.
        lie(HE,ITSHEART-.3f,TENDER,HEART,ASIDE,crown(SHE),{0,.10f,.05f});lie(SHE,ITSHEART-.3f,TENDER,ASIDE,OFFER,crown(HE),{0,-.10f,-.05f});
        who[SHE].holds.push_back({1,ITSHEART+.55f,C2+.3f,[=,this](float t){V o=V{-62,0,-625};o.y=ground(o.x,o.z)+215+4*sinf(t*1.55f);return Frame::look(o,unit(V{-.97f,.02f,.10f}),unit(V{.04f,.90f,.42f}));},FLAT,.8f,.6f});
        who[HE].at(ITSHEART+1.2f).face(BEAM).head(.08f,.08f,.06f).over(.6f);
    }

    // ================================================================ the bridge: us
    void bridge(){
        hill(SEETHAT-SEEN,1700,1220,-190,.22f,.05f);
        at(t0("star",SEETHAT)-.05f,ORRERY,0,{{0,150,0},6400,0,.10f,.28f,{900,-100,0}},{{0,250,0},4300,0,.10f,.42f,{900,-150,0}});
        at(GROWING-SEEN,GLASSHOUSE,bit(JU)|bit(FE)|bit(AD)|bit(OKA),{{0,760,-300},4100,.03f,.03f,.06f},{{130,1360,-300},3000,.03f,.03f,.06f});
        at(ASSMART-.12f,GLASSHOUSE,bit(JU)|bit(FE)|bit(AD)|bit(OKA),{{0,860,-300},3500,-.10f,.0f,.04f,{0,300,0}},{{110,1300,-300},2650,-.08f,.0f,.04f,{0,420,0}});
        at(HOPINGT-SEEN,GLASSHOUSE,bit(JU)|bit(FE)|bit(AD)|bit(OKA),{{290,900,-200},3080,.16f,.02f,.06f},{{40,1120,-200},1900,.12f,.02f,.06f});
        at(OHLOVE-SEEN,HILL,PAIR,{{0,540,-640},2350,-.06f,.27f,.05f},{{0,470,-640},1560,-.05f,.27f,.05f}); // lower, so the sky has room for a sign
        at(THEIRNEST-SEEN,HOME,bit(JU)|bit(FE)|bit(AD)|bit(OKA),{{0,1020,-250},5000,.04f,.04f,.14f},{{0,1130,-250},2900,.03f,.04f,.12f});
        hill(CANT-SEEN,1700,1330,-60,.12f,.05f);
        at(IFTHEY-SEEN,HILL,PAIR,{{0,560,-640},2450,.05f,.27f,.04f},{{0,480,-640},1580,.04f,.27f,.04f});
        at(ONTHEIR-SEEN,EARTH,0,{{0,0,0},4600,0,0,-.12f},{{0,120,0},2900,0,0,-.12f});
        const V STAR{700,5600,-200};
        lie(HE,SEETHAT-.3f,DELIGHT,SKYWARD,HEART,STAR,{-.04f,-.04f,0});lie(SHE,SEETHAT-.3f,TENDER,HEART,ASIDE,STAR);
        Part &j=who[JU],&f=who[FE],&a=who[AD],&k=who[OKA];const V TOP{0,1900,-420},POT{0,240,-420};
        for(float t:{GROWING,ASSMART,HOPINGT}){
            j.place(t-SEEN,{-760,0,-300},.95f);f.place(t-SEEN,{760,0,-520},-.60f);a.place(t-SEEN,{330,0,-60},-.95f);k.place(t-SEEN,{1220,0,-160},-.78f);
            j.at(t-.4f).left(OFFER).right(HIP).face(HOPE).look(TOP).head(-.04f).over(.1f);f.at(t-.4f).arms(FOLD).face(DELIGHT).look(TOP).head(-.05f).over(.1f);a.at(t-.4f).arms(PAW).face(BEAM).look(TOP-Y*300).head(-.06f).over(.1f);k.at(t-.4f).left(HEART).right(DOWN).face(HOPE).look(TOP).head(-.04f).over(.1f);}
        // The can, tipped; what comes out is numbers.
        j.holds.push_back({0,GROWING-SEEN,HOPINGT-SEEN,[=,this](float t){const Frame c=canGrip(t);return fist(c.at({0,2,0}),c.x,unit(c.z*-.62f-c.y*.70f),0);},GRIP,.001f,.001f});
        j.at(GROWING+.7f).look(POT+Y*300).face(TENDER).head(.05f).over(.5f);f.at(GROWING+1.4f).left(OFFER).right(DOWN).face(BEAM).look(TOP).over(.6f);
        // Hoping. Ada hugs the pot.
        a.place(HOPINGT-SEEN,{240,0,-190},-.95f);a.at(HOPINGT-.3f).arms(SELFHUG).spine(.18f).face(TENDER).look(TOP-Y*500).head(-.10f,0,.10f).over(.1f);j.at(HOPINGT-.3f).arms(CLASP).face(HOPE).look(TOP).over(.1f);j.at(HOPINGT+1.6f).face(BEAM).look(TOP-Y*200).head(-.05f,0,.06f).over(.6f);f.at(HOPINGT+1.2f).left(HEART).right(DOWN).face(HOPE).over(.6f);
        lie(SHE,OHLOVE-.3f,TENDER,HEART,ASIDE,crown(HE),{0,-.10f,-.06f});lie(HE,OHLOVE-.3f,HOPE,ASIDE,HEART,crown(SHE),{0,.10f,.04f});
        who[SHE].at(THATSJUST+.2f).left(OFFER).face(EARNEST).over(.5f);who[SHE].at(THATSJUST+1.9f).look(nook()+Y*60).head(.06f).over(.5f);who[HE].at(THATSJUST+2.1f).look(nook()+Y*60).face(WORRY).head(.08f).over(.6f);who[SHE].at(THATSJUST+4.0f).left(HEART).look(crown(HE)).face(TENDER).over(.6f);
        // Home.

        j.place(THEIRNEST-SEEN,{-620,0,-820},.42f);f.place(THEIRNEST-SEEN,{560,0,-860},-.36f);a.place(THEIRNEST-SEEN,{-20,0,-1020},0);k.place(THEIRNEST-SEEN,{1010,0,-300},-1.05f);
        j.at(THEIRNEST-.4f).left(PRESENT).right(HEART).face(BEAM).look({0,1000,-1000}).head(0,.05f,.05f).over(.1f);f.at(THEIRNEST-.4f).left(DOWN).right(WELCOME).face(BEAM).look({-620,1290,-820}).over(.1f);a.at(THEIRNEST-.4f).arms(VEE).face(BEAM).look({0,1100,2000}).over(.1f);k.at(THEIRNEST-.4f).left(HEART).right(OFFER).face(DELIGHT).look({0,900,-900}).over(.1f);
        f.at(THEIRNEST+1.4f).look({-20,860,-1020}).right(OFFER).over(.6f);a.at(THEIRNEST+1.6f).arms(DOWN).look({560,1300,-860}).head(-.06f,.12f,0).over(.6f);j.at(THEIRNEST+2.3f).look({560,1330,-860}).left(DOWN).face(TENDER).over(.6f);k.at(THEIRNEST+2.6f).look({560,1330,-860}).face(BEAM).head(0,0,.06f).over(.5f);
        lie(HE,CANT-.3f,PLEAD,OFFER,ASIDE,crown(SHE),{0,.10f,.05f});lie(SHE,CANT-.3f,WORRY,HEART,ASIDE,crown(HE),{0,-.08f,-.03f});
        lie(SHE,IFTHEY-.3f,TENDER,ASIDE,HEART,UP+X*2400,{0,0,0});lie(HE,IFTHEY-.3f,WORRY,ASIDE,HEART,crown(SHE),{0,.10f,.04f});who[SHE].at(BUTDONT).look(crown(HE)).face(WORRY).head(.03f,-.10f,-.04f).over(.5f);who[HE].at(BUTDONT+.5f).look(UP+X*2400).face(SORROW).over(.6f);
    }
    Frame canGrip(float t)const{const float tip=ss(GROWING+.45f,GROWING+1.1f,t);return Frame{{-430,1050+8*sinf(t*1.3f),-380}}.turn(Y,-.05f).turn(Z,-.06f-.52f*tip);}

    // ================================================================ "Do you think they'll figure it out in time?"
    float LAST=237.5f;
    void outro(){
        LAST=S.end("i hope so",HOPESO)+2.2f;const float t=FIGURE-1.45f;
        hill(t,1750,1320,0,0,.08f);
        at(LAST,HILL,PAIR,{{0,1050,-700},5600,0,0,0,{0,2700,0}},{{0,1250,-700},2900,0,0,0,{0,3500,0}},5);
        const V STAR{700,5600,-200};
        lie(HE,t-.3f,WORRY,ASIDE,HEART,STAR,{0,.02f,.10f});lie(SHE,t-.3f,TENDER,HEART,ASIDE,STAR,{0,-.02f,-.10f});
        who[HE].at(FIGURE+.9f).look(crown(SHE)).face(PLEAD).head(0,.10f,.10f).over(.6f);who[SHE].at(FIGURE+1.7f).look(crown(HE)).face(WORRY).head(0,-.10f,-.10f).over(.6f);
        who[SHE].at(HOPESO-.95f).look(STAR).face(HOPE).head(-.03f,0,-.10f).over(.6f);who[HE].at(HOPESO+.7f).look(STAR).face(HOPE).head(-.03f,0,.10f).over(.7f);
        lie(HE,LAST-.3f,HOPE,ASIDE,HEART,STAR,{0,0,.10f});lie(SHE,LAST-.3f,HOPE,HEART,ASIDE,STAR,{0,0,-.10f});
    }

    // ================================================================ the light
    // Moonlight is cool and comes from behind his shoulder; anything that feels right gives off amber; the grown mind is blue.
    V glowAt(Where w)const{
        switch(w){case TALE:return bowl()+Y*170;case COZY:return {0,ground(0,0)+190,240};case FEAST:return {0,ground(0,-100)+330,-100};case SHARP:return {0,150,0};case CREST:return {0,ground(0,-900)+150,-900};default:return nook()+Y*190;}
    }
    float warmth(Where w,float t){ // how right the nest in the picture feels
        switch(w){
            case TALE:return t<PEOPLE_-.6f?.4f:.12f+ss(RIGHT-.05f,RIGHT+.40f,t);
            case COZY:return .55f+.55f*ss(FELT,CORRECT_+.3f,t);
            case FEAST:return t<TILL?1.1f:.06f;
            case SHARP:return .35f+.75f*ss(WISDOM+.4f,WISDOM+2.2f,t);
            case CREST:return .9f;
            case HILL:{for(float c:{C1,C2,C3}){const float n=t0("never here",c+18);if(t>n-.2f&&t<n+4&&shot(t)==shot(n+.1f))return mix(.8f,.16f,ss(n,n+1.1f,t));}return .8f;}
            default:return 0;}
    }
    Light light(float t,const Lens& lens)override{
        Rig r;const Where w=where(t);const View& v=view(shot(t));const V c=lens.target;const float span=std::clamp((aspect>1?v.width:v.width*1.6f)*.78f,900.f,5600.f);
        auto moon=[&](V k,V rgb_,V sky,V rim){r.flood(unit(k),rgb_,c,span);r.light.skyRGB=sky;r.light.rimRGB=rim;};
        const V cool{.62f,.74f,1.06f},dusk{.105f,.130f,.215f},edge{.55f,.76f,1.28f};
        moon(V{-.48f,.62f,.66f},cool,dusk,edge);
        switch(w){
        case HILL:case TALE:case COZY:case CREST:case SHARP:case ROW:case AGES:case FEAST:case WIND:{
            const V g=glowAt(w);const float k=warmth(w,t);
            if(k>0)r.spot(g+Y*70,g+V{0,760,-560},66,16,ember(2.1f*k),w==FEAST?2400:1250,0,.55f,.35f);
            if(w==TALE){r.spot(g+Y*90,g+V{0,760,500},66,14,ember(1.0f*k),900,0,.5f,.3f);r.spot({-1650,ground(-1650,-300)+330,-300},{-1650,1000,-620},60,16,ember(1.0f),800,0,.5f,.3f);r.spot({1700,ground(1700,-340)+330,-340},{1700,1000,-660},60,16,ember(1.0f),800,0,.5f,.3f);}
            if(w==ROW)for(int j=0;j<4;j++){const V o=rowAt(j,aspect<1);r.spot(o+V{0,900,120},o,17,9,ember(2.0f*ss(rowWhen(j)-.05f,rowWhen(j)+.2f,t)),0,.0f,.4f,.3f);}
            if(w==FEAST){r.spot({0,2300,600},{0,300,-300},58,22,ember(t<TILL?.75f:.35f),0,0,.4f,.3f);}
            r.spot({c.x+900,c.y+700,c.z+3400},c,40,20,V{.24f,.24f,.30f},0,0,.5f,.25f); // enough on the faces to read them by
            break;}
        case FORTY:moon(V{-.35f,.85f,.35f},cool*1.1f,dusk,edge);break;
        case WORLDS:case STARS:case PICTURE:case READER:case LITTLE:case ORRERY:case EARTH:case PASSED:
            moon(V{-.62f,.48f,.62f},V{1.05f,.98f,.92f},V{.085f,.105f,.18f},edge);
            if(w==ORRERY)r.spot(SUN,SUN+X*3000,88,2,V{2.4f,1.7f,.8f},0,0,.35f,.4f);
            if(w==PICTURE)r.spot({0,500,500},{0,1500,-600},86,4,ember(1.6f),2600,0,.6f,.3f);
            if(w==LITTLE){r.spot({0,520,60},{0,-600,60},84,8,ember(2.2f),1500,0,.6f,.4f);r.spot({700,1500,2200},{0,100,0},46,24,V{.62f,.52f,.42f},0,0,.5f,.3f);}
            if(w==READER)r.spot({900,1300,1600},{0,400,0},46,24,V{.42f,.34f,.28f},0,0,.5f,.3f);
            break;
        case ABROAD:case TRIO:
            moon(V{-.45f,.62f,.66f},V{.98f,.92f,1.10f},V{.14f,.13f,.23f},V{.5f,.95f,1.1f});
            r.spot({900,1500,2300},{0,500,0},46,24,V{.40f,.33f,.30f},0,0,.5f,.3f);break;
        case SEA:case DIAL:case FLEET:
            moon(V{.50f,.60f,.66f},V{1.0f,.95f,1.0f},V{.105f,.125f,.21f},V{.45f,.85f,1.15f});
            r.spot({900,1900,2300},{420,1100,0},30,16,V{.60f,.46f,.31f},0,0,.5f,.04f);break;
        case DIALS:moon(V{-.3f,.6f,.75f},V{1.1f,1.02f,.95f},V{.12f,.13f,.2f},edge);break;
        case AIR:moon(V{-.45f,.75f,.45f},cool*1.25f,V{.12f,.15f,.25f},edge);break;
        case EGGS:moon(V{-.45f,.6f,.7f},cool*.55f,V{.06f,.075f,.13f},edge*.7f);for(int s:{-1,1})r.spot({s*430.f,170,330},{s*430.f,-200,500},86,4,ember(1.2f),900,0,.6f,.3f);break;
        case GLASSHOUSE:{const float g=.35f+.65f*grown(t);moon(V{-.40f,.66f,.66f},V{.70f,.78f,1.0f},V{.10f,.115f,.17f},V{.4f,.6f,1.2f});
            r.spot({0,1500,-250},{0,1100,1200},87,3,cherenkov(1.7f*g),2300,0,.6f,.4f);r.spot({0,1200,-250},{-1200,1100,-250},80,8,cherenkov(1.0f*g),1900,0,.6f,.4f);r.spot({0,1200,-250},{1200,1100,-250},80,8,cherenkov(1.0f*g),1900,0,.6f,.4f);
            r.spot({900,2200,2600},{0,1000,-300},44,22,V{.62f,.46f,.32f},0,0,.5f,.3f);break;}
        case HOME:moon(V{-.35f,.72f,.62f},V{1.0f,.74f,.50f},V{.16f,.11f,.085f},V{.8f,.5f,.3f});r.spot({0,1530,-330},{0,0,-330},76,12,V{2.1f,1.35f,.62f},2300,0,.6f,.4f);r.spot({700,1900,2400},{0,900,-500},46,22,V{.55f,.40f,.26f},0,0,.5f,.3f);break;
        case BLUE:case BLUEDIAL:case SKETCH:
            moon(V{.48f,.60f,.66f},V{.52f,.62f,.98f},V{.060f,.080f,.16f},V{.35f,.7f,1.5f});r.spot({200,900,900},{300,900,0},84,6,cherenkov(.9f),1700,0,.6f,.5f);break;
        case PIER:{const V s=passer(t).o;moon(V{-.42f,.60f,.68f},V{.60f,.66f,.90f},V{.095f,.11f,.18f},edge);const float h=hope(t);
            r.spot({-1440,1960,-1100},{-300,600,-700},80,12,ember(1.7f*h+.25f),2300,.0f,.5f,.3f);r.spot({1440,1960,-1100},{300,600,-700},80,12,ember(1.7f*h+.25f),2300,0,.5f,.3f);
            r.spot(s+V{0,1500,0},{s.x,900,-900},78,10,cherenkov(2.4f),4300,0,.6f,.4f);r.spot({500,1800,3300},{0,900,-800},40,22,V{.26f,.22f,.20f},0,0,.5f,.2f);break;}
        default:break;
        }
        const float in=ss(.05f,2.2f,t),out=1-ss(length-1.5f,length-.35f,t);r.light.exposure*=in*out;
        return r.light;
    }
    float hope(float t)const{return 1-.72f*ss(t0("it was never",C3)-.2f,t0("it was never",C3)+1.8f,t);}
    float grown(float t)const{return .10f+.25f*ss(GROWING+1.2f,ASSMART-.2f,t)+.50f*ss(ASSMART-.1f,HOPINGT-.3f,t)+.15f*ss(HOPINGT,HOPINGT+2,t);}
    Lens lens(float t)override{
        Lens l=Staged::lens(t);
        if(where(t)==SHARP){const float u=smooth(sat((t-WISDOM-.30f)/1.7f));l.aperture=mix(150.f,16.f,u);l.focus*=mix(.42f,1.f,u);} // wisdom sharpens up the answer
        return l;
    }

    // ================================================================ the frame
    int cast()const override{return PEOPLE+6;}
    template<class F> static void mini(Mesh& g,Frame f,float k,F fn){ // the same thing, smaller: built at its own size about the origin
        const size_t from=g.v.size();fn(g);for(size_t i=from;i<g.v.size();i++){auto& v=g.v[i];v.p.xyz=f.at(V(v.p.xyz)*k);v.n.xyz=f.dir(V(v.n.xyz));}
    }
    Frame vessel(int k,Where w,float t)const{
        const float a=t*.9f+k*2;Frame f{{0,-190+16*sinf(a),0}};
        if(w==FLEET){const float u=t-t0("and never build",C2);const V at_[3]={{-1700+230*u,0,0},{2100-200*u,0,-3300},{-900+180*u,0,-7600}};const float yaw[3]={.10f,pi-.25f,-.5f};f.o+=at_[k];f=f.turn(Y,yaw[k]);}
        return f.turn(Z,.020f*sinf(a+.6f)).turn(X,.026f*sinf(t*.7f+k));
    }
    static float want(int k){const float w[3]={.95f,-1.15f,2.5f};return w[k];}
    static const Hull& hull(int k){static const Hull* h[3]={&GALLEON,&TEACUP,&PLUM};return *h[k];}
    Frame passer(float t)const{const float u=t-t0("it's not aiming",C3);return Frame{{-5600+1350*u,-1300+20*sinf(t),1750}}.turn(Z,.015f*sinf(t*.8f));}
    // A captain's slate is in their hands from the first frame of a shot to the last. It waits with its blank side out and turns
    // over between the two hands (0 blank, 1 the answer) on the word.
    static constexpr float TURN=.34f,LETGO=.42f;
    bool slated(Where w,float t)const{return (w==ABROAD&&t>ASK-SEEN-.0101f)||w==TRIO||(w==SEA&&t>t0("they could",C1)-SEEN-.0101f&&t<t0("and never build",C1)-SEEN-.0101f);}
    float answered(int k,Where w,float t)const{return w==ABROAD?enter(t,ATONCE-.18f,TURN,.06f):w==TRIO?enter(t,t0("they could",C2)+.10f+.16f*k,TURN,.06f):1;}
    static Frame twoHands(const Pose& b,float turn){V z=unit(b.bone[CHEST].z+Y*.10f),o=mix(held(b,0).o,held(b,1).o,.5f);const float a=pi*(1-turn);return Frame::look(o+z*(34+70*fabsf(sinf(a))),z).turn(X,-a)*Frame{{0,-SLATE_LOW,0}};}
    Frame slateAt(int k,Where w,float t,const Pose& b)const{
        const float off=THEYJUST+.30f;if(w!=ABROAD||t<off)return twoHands(b,answered(k-CM,w,t));
        // One hand lets go: the slate swings down round the other one and hangs there, edge on, beside the leg.
        const Pose p=who[k].pose(off);const Frame was=twoHands(p,1);const V grip=was.local(held(p,0).o);
        const float u=smooth(sat((t-off)/LETGO)),rock=t>off+LETGO*.6f?.20f*sinf(9*(t-off-LETGO*.6f))*expf(-3.2f*(t-off-LETGO*.6f)):0;
        Frame f{{},was.x,was.y,was.z};f=Frame{{}}.turn(Y,1.15f*u)*f.turn(Z,pi*.5f*u+rock*u);f.o=held(b,0).o-f.dir(grip);return f;
    }
    void person(Mesh& g,int k,Where w,float t){
        const Part& p=who[k];
        if(k<=K5){
            const Plumage* look=k==HE||k==BOY?&HIM:k==SHE||k==GIRL?&HER:k==OLD?&ELDER:&KIN[k-K0];
            auto carry=[&](Mesh& q,const Pose& b){
                if(k==OLD&&w==TALE&&t<BELIEVED-SEEN-.0101f){Frame l=held(b,0),r=held(b,1);V o=mix(l.o,r.o,.5f);art.flat(q,art.book,Frame::look(o+V{0,-40,46},unit(V{0,.42f,1})),.62f,14);}
                if(k==OLD&&w==TALE&&t>BELIEVED-SEEN-.0101f){V o=lastStone(t);const float u=smooth(sat((t-RIGHT+.70f)/.18f));V h=b.bone[WRIST_R].at({0,-60,60});stone(q,mix(h,o,u),stoneR(5,BOWL_R),901,warmth(TALE,t),.74f);}
                if((k==K0||k==K1)&&w==WIND){const int h=k==K0?1:0;art.flat(q,art.forecast,held(b,h,unit(V{h?.2f:-.2f,.05f,1}),6),.62f,6);}
            };
            if(k==BOY||k==GIRL){ // chicks: the same birds, long ago
                const V o=p.mark(t).at;mini(g,Frame{o*(1-SMALL)},SMALL,[&](Mesh& q){Plumage young=*look;young.scarf=0;young.crest*=.75f;young.stout=1.06f;feathered(q,p,young,t);});return;}
            feathered(g,p,*look,t,carry);return;
        }
        if(k<=CI){
            const int i=k-CM;const bool aboard=w==SEA||w==DIAL||w==FLEET;Scope s(g,aboard?vessel(i,w,t):Frame{});
            furry(g,p,*furs[i],t,[&](Mesh& q,const Pose& b){
                if(slated(w,t))slate(q,slateAt(k,w,t,b),.72f);
                if(w==READER){Frame l=held(b,0),r=held(b,1);V o=mix(l.o,r.o,.5f);art.flat(q,art.book,Frame::look(o+V{0,-95,44},unit(V{0,.62f,1})),.48f,12);}
            });return;
        }
        dressed(g,p,EVERYDAY,t,Moment{});
        if(k==JU&&w==GLASSHOUSE&&t<HOPINGT-SEEN-.0101f)can(g,canGrip(t));
    }
    float width()const{return widthNow;}
    float widthNow=0;
    void note(Mesh& g,int id,V at_,float wide,float tall,float when,float t,float lean=0,float gone=1e6f)const{ // a tag let down on a string, sized to the picture
        if(t<when-.05f||t>gone+.5f)return;
        const float mm=(aspect>1?wide:tall)*widthNow/art.pieces[id].w;const float in=enter(t,when,.42f,.4f)*(1-smooth(sat((t-gone)/.45f)));tag(g,id,at_,mm,in,t,lean,float(id%7));
    }
    // Where the picture's lower edge falls on the ground in this shot, at its nearest to us: the grass has to reach it.
    float foot(float t){
        const int i=shot(t);const float a=shots[i].t+.001f,b=(i+1<int(shots.size())?shots[i+1].t:length)-.04f;float z=-1e4f;
        for(float u:{a,(a+b)/2,b}){const Lens l=lens(u);const Frame f=l.frame();const float W=l.width*.5f,D=len(l.eye-l.target);for(float x:{-W,0.f,W}){const V d=f.dir({x,-W/aspect,-D});if(d.y<-1)z=std::max(z,l.eye.z+d.z*(l.eye.y/-d.y));}}
        return z;
    }
    void meadowFor(Mesh& g,Where w,float t){
        vector<Bare> b;
        if(w==HILL){b={{0,-40,330,300}};for(int k:{HE,SHE})for(float u:{-230.f,40.f,300.f,520.f}){V q=along(k,u);b.push_back({q.x,q.z,175,165});}}
        else if(w==TALE)b={{0,250,400,380},{0,-150,200,180},{-520,120,95,95},{520,120,95,95},{yonder(0).x,yonder(0).z-30,285,240},{yonder(1).x,yonder(1).z-30,285,240},{yonder(2).x,yonder(2).z-30,285,240},{yonder(3).x,yonder(3).z-30,285,240}};
        else if(w==ROW){b={{0,150,2300,760}};if(aspect<1)b={{0,-370,1300,430},{rowAt(4,true).x,845,330,350},{rowAt(5,true).x,845,330,350}};}else if(w==COZY)b={{0,0,520,480}};
        else if(w==CREST)b={{-300,-1040,220,180},{300,-1040,220,180},{0,-900,330,260}};
        else if(w==FEAST)b={{0,-100,1150,1000},{-1500,-240,240,240},{1500,-240,240,240},{-980,-760,240,240},{980,-760,240,240},{-360,-980,240,240},{360,-980,240,240},{-760,300,240,240}};
        else if(w==AGES)b={{0,0,2700,900}};else if(w==WIND)b={{-640,0,250,230},{640,0,250,230}};else if(w==SHARP)b={{0,0,520,480}};
        meadow(g,t,b,1,t>LAST-.02f?(aspect<1?5400:3300):w==CREST?(aspect<1?2600:300):aspect<1?3300:w==FEAST?2500:w==HILL&&lens(t).width>4000?3300:1500,w==HILL?1.9f:1.f,std::min(5600.f,foot(t)+160));
    }
    const V SUN{-2350,150,-200};
    void orrery(Mesh& g,float t)const{
        g.patch(64,40,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};float k=.74f+.26f*hum(n.x*3+t*.1f,n.y*3+n.z*2);return Vertex(SUN+n*620,Paint(V{1.f,.62f,.17f},MATTE,.5f),Q{0,0,-4,1.7f*k},n);},true);
        const float R[3]={1250,2150,3300},rad[3]={120,215,330},a0[3]={2.0f,.55f,1.52f};const V col[3][2]={{rgb(0x9a8a80),rgb(0x6a5f5c)},{rgb(0xe6c98a),rgb(0xc99a5a)},{{},{}}};
        for(int k=0;k<3;k++){g.tube(150,6,[&](float u){float a=u*tau;return four(SUN+V{R[k]*sinf(a),0,R[k]*cosf(a)*.62f},8.f);},Paint(0xd9a94e,BRASS,.3f),Y);
            const float a=a0[k]+(t-SEETHAT)*.018f*(3-k);V o=SUN+V{R[k]*sinf(a),0,R[k]*cosf(a)*.62f};if(k<2)ball(g,o,rad[k],col[k][0],col[k][1],k+3,t*.1f);else{globe(g,o,rad[k],1.4f+t*.05f);V m=o+V{560*sinf(t*.25f),130,560*cosf(t*.25f)};ball(g,m,86,rgb(0xd8dbe2),rgb(0xa8acb8),5);}
            // Each planet stands on a post, on an arm of the clockwork under the sun.
            const Paint brass(0xd9a94e,BRASS,.3f);const V hub=SUN-Y*(1050+150*k),foot{o.x,hub.y,o.z},out=unit(foot-hub);
            g.rod(o-Y*rad[k],foot,9,brass,10);g.oval(foot,{34,34,34},brass,16,12);g.rod(hub+out*(190-30*k),foot-out*20.f,17,brass,12);g.oval(foot+out*90.f,{44,26,44},brass,16,10);g.rod(foot,foot+out*80.f,12,brass,8);
            Craft(g).cylinder(hub-Y*28,230-30*k,56,brass,48,8);}
        g.rod(SUN-Y*600,SUN-Y*6000,58,Paint(0xb98638,BRASS,.35f),24);
    }
    // Someone else's ship going by, a line of light behind it.
    void wake(Mesh& g,std::function<V(float)> path,float head,float back,V hue,float r)const{g.tube(70,6,[&](float u){float q=mix(head-back,head,u);return four(path(q),r*(.04f+.96f*u*u));},Paint(hue,LAMP,.3f));}
    void passing(Mesh& g,float t,float from,int n,bool blue=false)const{
        for(int k=0;k<n;k++){const float s=k&1?-1.f:1.f,lift=blue?1090.f:k==0?760.f:k==1?-640.f:1250.f;auto path=[=](float q){return V{s*(-4200+8400*q),lift+(blue?160:420)*sinf(q*2.6f+k)-120*q,900-1500*fabsf(q-.5f)*(k==2?-1.f:1.f)-700};};
            const float u=.10f+.085f*(t-from)+.12f*k;wake(g,path,u,.55f,blue?cherenkov(2.4f):k==0?V{.5f,1.5f,1.2f}:k==1?V{1.6f,.9f,.6f}:V{1.0f,.8f,1.7f},17);
            V o=path(u),d=unit(path(u+.01f)-path(u-.01f));Frame f=Frame::look(o,unit(cross(d,Y)),Y);if(dot(f.x,d)<0){f.x=-f.x;f.z=-f.z;}mini(g,f,.24f,[&](Mesh& q){ship(q,Frame{{0,-700,0}},blue?GROWN:hull(k),t,0,want(k));});}
    }
    void build(Mesh& g,int part_,float t)override{
        const int i=shot(t);const Shot& s=shots[i];const Where w=Where(int(places[i].y));const View& v=view(i);const bool tall=aspect<1;widthNow=v.width;
        if(part_<PEOPLE){if(s.cast&bit(part_))person(g,part_,w,t);return;}
        const bool hill=w==HILL||w==TALE||w==ROW||w==COZY||w==CREST||w==FEAST||w==AGES||w==WIND||w==SHARP,space=w==WORLDS||w==STARS||w==PICTURE||w==READER||w==LITTLE||w==ORRERY||w==EARTH||w==PASSED||w==DIALS,sail=w==SEA||w==DIAL||w==FLEET||w==BLUE||w==BLUEDIAL||w==SKETCH;
        switch(part_-PEOPLE){
        case 0: // the ground
            if(hill)meadowFor(g,w,t);
            else if(sail){sea(g,t,(t-20)*(w==FLEET?60.f:520.f),0,v.yaw,w==FLEET?(tall?16000.f:9500.f):4800.f);}
            else if(w==PIER)sea(g,t,t*60,-900);
            else if(w==ABROAD||w==TRIO||w==EGGS)moor(g,w==EGGS);
            else if(w==AIR)valley(g,t);
            else if(w==FORTY)g.patch(60,40,[&](float u,float q){float x=(u-.5f)*14000,z=mix(5200.f,-9500.f,q);return Vertex(V{x,-4,z},Paint(mix(rgb(0x14302c),rgb(0x1f4238),.5f+.5f*hum(x*.002f,z*.003f)),VELVET,.95f),Q{x,z,1,0},Y);});
            break;
        case 1: // the sky
            if(w==GLASSHOUSE||w==HOME)heavens(g,t,0,w==HOME&&tall?-15000:-3500,.5f,false,0,0,w==HOME&&tall?1.4f:1.f);
            else if(space)heavens(g,t,v.yaw,tall?-17500.f:-11500.f,.62f,false,w==ORRERY?0.f:.8f,0,tall?1.45f:1.f);
            else if(w==AIR){heavens(g,t,0,-6500,.55f,true);}
            else if(w!=FORTY)heavens(g,t,sail||w==ABROAD||w==TRIO||w==EGGS?v.yaw:0,-1500,w==PIER?.5f:.62f,!sail&&w!=EGGS,(w==HILL&&t>FIGURE-2)?1.5f+.5f*ss(LAST,LAST+3,t):.8f,w==HILL?(tall?1500.f:-2700.f):0.f);
            if(hill||w==GLASSHOUSE)beyond(g,t,1);
            break;
        case 2:furniture(g,w,t,tall);break;
        case 3:if(w==TALE&&t<PEOPLE_-.55f)flock(g,t,V{tall?-3300.f:-6400.f,8300,-1500},V{tall?3000.f:5600.f,1300,-200},.6f,8.4f,tall?300.f:380.f);
            if(hill){daisies(g,t);if(w!=SHARP&&w!=ROW)fireflies(g,t);}else more(g,w,t,tall);break;
        case 4:words(g,w,t,tall);break;
        case 5:vessels(g,w,s.cast,t);break;}
    }
    void moor(Mesh& g,bool dark)const{ // the captains' own country
        g.patch(110,80,[&](float u,float v){float x=(u-.5f)*22000,z=mix(8500.f,-15000.f,v);float h=26*hum(x*.0011f,z*.0013f)+900*ss(3600,9000,-z+fabsf(x)*.3f)*(.6f+.4f*hum(x*.0004f,3));return Vertex(V{x,h-12,z},Paint(mix(rgb(dark?0x14192e:0x2c2a58),rgb(dark?0x202a44:0x4a3f86),.5f+.5f*hum(x*.0021f,z*.0027f)),VELVET,.95f),Q{x,z,1,0});});
        if(dark)return;Dice d{55};d();for(int i=0;i<900;i++){float x=(d()-.5f)*7600,z=mix(1700.f,-4600.f,d()),h=40+70*d(),a=d()*tau;if(fabsf(x)<1500&&z>-420&&z<700)h*=.35f;V o{x,26*hum(x*.0011f,z*.0013f)-14,z};g.curve({four(o,5.f),four(o+Y*h*.6f+V{9*sinf(a),0,9*cosf(a)},4.f),four(o+Y*h+V{26*sinf(a),-6,26*cosf(a)},7.f)},Paint(mix(rgb(0x5a4fa0),rgb(0x58b0a8),d()),MATTE,.7f),5,5);}
    }
    void furniture(Mesh& g,Where w,float t,bool tall){
        const float hot=warmth(w,t);
        switch(w){
        case HILL:nest(g,nook(),215,7,hot,11,1e3f,84,t);break;
        case CREST:bedded(g,0,-900,235,7,hot,11,96,t);break;
        case TALE:nest(g,bowl(),BOWL_R,t>IF-SEEN-.0101f?5:5,hot,21,t>IF-SEEN-.0101f?1e3f:t<BELIEVED-SEEN-.0101f?0.f:1e3f,96,t);
            {const int n[4]={3,5,7,2};for(int k=0;k<4;k++)bedded(g,yonder(k).x,yonder(k).z,230,n[k],1,31+k,104,t);}break;
        case ROW:{const int n[6]={2,3,5,7,4,6};for(int k=0;k<6;k++){V o=rowAt(k,tall);const float lit=k<4?ss(rowWhen(k)-.06f,rowWhen(k)+.22f,t):0,hop=k<4?40*bell((t-rowWhen(k)-.10f)/.14f):0;if(tall){Scope up(g,Frame{Y*hop});bedded(g,o.x,o.z,rowR(k,tall),n[k],lit*1.1f,41+k,150,t);}else nest(g,o+Y*hop,rowR(k,tall),n[k],lit*1.1f,41+k,1e3f,150,t);}break;}
        case COZY:nest(g,{0,ground(0,0),0},300,7,hot,27,1e3f,230,t);break;
        case SHARP:nest(g,{0,ground(0,0),0},400,5,hot,77,1e3f,250,t);break;
        case FEAST:nest(g,{0,ground(0,-100),-100},790,91,t<TILL?1.05f:0,91,1e3f,190,t);
            for(int s:{-1,1}){const V p{s*1950.f,ground(s*1950.f,-900),-900};g.rod(p,p+Y*1900,22,Paint(0x8a6240,WOOD,.6f),12);}
            bunting(g,{-1950,ground(-1950,-900)+1860,-900},{0,1980,-1000},190,9,t);bunting(g,{0,1980,-1000},{1950,ground(1950,-900)+1860,-900},190,9,t+2);for(int k=0;k<7;k++){float x=(k-3)*560.f;lantern(g,{x,1660-70.f*(k&1),-960},74,1.25f,k&1?V{1.f,.62f,.24f}:V{1.f,.45f,.30f});}break;
        case FORTY:{const float a=TILL+.12f,b=THIRTEEN+.30f,end_=S.end("wall to wall",TILL);
            for(int k=0;k<91;k++){const int r_=k/13,c_=k%13;Dice d{uint32_t(k*61+7)};d();V heap=seat((k*37)%91,91,980);const float u=smooth(sat((t-a-.55f*d())/std::max(.4f,b-a-.55f)));V to=corner(r_,c_)+Y*70;const float off=ss(b+.15f+r_*.16f,b+.45f+r_*.16f,t);(void)end_;stone(g,mix(heap,to,u)+Y*(120*sinf(pi*u)),98,k+900,1.05f*(1-off));}
            if(tall||!tall)for(int r_=0;r_<7;r_++){const float in=ss(b+.05f+r_*.16f,b+.35f+r_*.16f,t);g.rod(corner(r_,0)+V{-190,4,122},mix(corner(r_,0)+V{-190,4,122},corner(r_,12)+V{190,4,122},in),in>.01f?4.5f:.01f,Paint(V{.80f,.88f,1.0f}*.9f,LAMP,.3f),6);}break;}
        case AGES:{const int n[4]={3,7,13,31};const float R[4]={230,290,370,500};const int sticks[4]={100,120,150,200};for(int k=0;k<4;k++){const V o=ageAt(k,tall);bedded(g,o.x,o.z,R[k],n[k],1.1f*ss(AGE+.05f+k*.72f,AGE+.45f+k*.72f,t),61+k,sticks[k],t);}break;}
        case WIND:{const float x=tall?-800.f:-1560.f;windsock(g,{x,ground(x,-800),-800},t,tall?1500.f:1330.f);}streaks(g,t,{0,1000,-300},{3200,620,700});break;
        case AIR:for(int s:{-1,1}){const V o=s<0?V{tall?-1750.f:-2750.f,0,-3300}:V{tall?1330.f:2300.f,0,tall?-1500.f:-2300.f};g.rod(o,o+Y*620,34,Paint(0x7a5638,WOOD,.6f),10);art.flat(g,s<0?art.river:art.home,Frame{o+V{0,560,40}},tall?2.2f:2.9f,40);}streaks(g,t,{0,2700,-300},{3800,700,1500},12);break;
        case WORLDS:worlds(g,t,tall);break;
        case READER:{const float r=1050;ball(g,{0,-r+6,0},r,rgb(0x3f8f86),rgb(0x2a5f78),4,.3f);spire(g,{-640,-240,-260},760,120,rgb(0xe2b6c0),{1.f,.8f,.5f});parasol(g,{560,-190,-360},620,330,rgb(0xf0c46a),rgb(0x7a4a86));spire(g,{860,-560,-100},430,90,rgb(0x9ad0c0),{1.f,.7f,.4f},1,5);break;}
        case STARS:{const int n[5]={2,3,5,7,11};const float R=tall?330:390;for(int k=0;k<5;k++){const V o=starAt(k,tall);const float at_=starWhen(k),lit=ss(at_-.06f,at_+.25f,t);thread(g,o+Y*(R*.2f));Scope q(g,Frame{o}.turn(X,.72f).turn(Y,.05f*sinf(t*.7f+k)));nest(g,{},R,n[k],1.35f*lit,51+k,1e3f,66,t);}
            Dice d{12};d();for(int k=0;k<5;k++)for(int j=0;j<16;j++){float a=d()*tau,q=(1.2f+.7f*d())*R;const float lit=ss(starWhen(k),starWhen(k)+.3f,t);spark(g,starAt(k,tall)+V{q*sinf(a),q*cosf(a),120},(7+9*d())*lit+.01f,V{2.2f,1.6f,.7f}*(.45f+.4f*sinf(t*3+j)));}break;}
        case PICTURE:nest(g,{0,-420,0},1450,7,1.15f,7,1e3f,240,t);ringed(g,{0,1240+30*sinf(t*.8f),-100},560,rgb(0x6fb7ae),rgb(0xf0d9a0));thread(g,{0,1750,-100});break;
        case ABROAD:case TRIO:{const float up=w==TRIO?1:ss(BUILTL-1.2f,BUILTL+1.5f,t);
            spire(g,{-640,0,-1150},2050,300,rgb(0xe2a8b8),{1.f,.80f,.45f},w==ABROAD&&t<ASK-SEEN-.0101f?.35f+.65f*up:1);spire(g,{700,0,-1500},2700,340,rgb(0x8fd0c4),{1.f,.72f,.40f},w==ABROAD&&t<ASK-SEEN-.0101f?.45f+.55f*up:1,9);spire(g,{-2500,0,-2700},2900,420,rgb(0xb7a4e6),{.6f,1.f,.9f});spire(g,{2700,0,-3000},2500,380,rgb(0xe6c98a),{1.f,.7f,.5f});
            parasol(g,{-1750,0,-900},1500,760,rgb(0xe8825a),rgb(0x5a3f86));parasol(g,{1850,0,-1000},1250,640,rgb(0x5ab0a8),rgb(0x7a4a6a));parasol(g,{200,0,-3300},2300,1150,rgb(0xd9a0c8),rgb(0x4a4a8a));parasol(g,{-3600,0,-3300},2600,1300,rgb(0x7fb8e0),rgb(0x5a4a7a));break;}
        case EGGS:for(int k:{0,1}){const float s_=k?1.f:-1.f,b=.5f+.5f*sinf(tau*S.beat(t)*.5f);twigs(g,{s_*430,-20,0},250,81+k,210,.42f);egg(g,{s_*430,300,0},300,7+k,b,-s_*.07f);}break;
        case ORRERY:orrery(g,t);break;
        case EARTH:globe(g,{0,0,0},980,-1.2f+t*.035f);break;
        case PASSED:globe(g,{0,-250,0},900,-1.0f+t*.035f);break;
        case LITTLE:{ball(g,{0,-650,0},900,rgb(0x4f9a70),rgb(0x33746a),6,.5f);nest(g,{0,236,60},150,7,1.2f,11,1e3f,60,t);const V p{-190,230,-40};g.rod(p,p+Y*430,8,Paint(0x8a6240,WOOD,.6f),8);art.flat(g,art.pennant,Frame{p+V{120,290,0}},.38f,6);
            // The same grass as on the hill: blades that bend, in tufts, and a few moon daisies.
            Dice d{31};d();for(int k=0;k<5200;k++){
                const float a=d()*tau,b=.16f+1.35f*powf(d(),.62f);V n{sinf(a)*sinf(b),cosf(b),cosf(a)*sinf(b)};const V o=V{0,-653,0}+n*901;if(len(V{o.x,0,o.z-60})<205)continue;
                const float tuft=.55f+.45f*hum(n.x*9+3,n.z*9),h=(24+46*d())*tuft,w=3.4f+2.6f*d(),q=d()*tau,lean=.25f+.6f*d();
                const V e=unit(cross(n,fabsf(n.x)<.8f?X:Z)),s=e*cosf(q)+cross(n,e)*sinf(q),way=unit(cross(s,n)+X*(.5f*sinf(t*1.1f+o.x*.006f)),X);
                const V low=mix(rgb(0x2f6f54),rgb(0x3f8a62),d()),high=mix(rgb(0x8fc09a),rgb(0xb4d6a0),d());
                g.patch(1,4,[&](float u,float v){Vertex p(o+n*(h*(v-.18f*lean*v*v))+way*(h*lean*.6f*v*v)+s*((u-.5f)*w*(1-.94f*v*v)),Paint(mix(low,high,v),MATTE,.65f),Q{});p.n.xyz=unit(cross(s,n)*(dot(cross(s,n),Z)<0?-.6f:.6f)+n);return p;});}
            for(int k=0;k<34;k++){
                const float a=d()*tau,b=.28f+1.0f*d();const V n{sinf(a)*sinf(b),cosf(b),cosf(a)*sinf(b)},o=V{0,-650,0}+n*900,top=o+n*(52+26*d());if(len(V{o.x,0,o.z-60})<250)continue;
                g.rod(o,top,1.6f,Paint(0x3f6a4a,MATTE,.7f),5);Scope s(g,Frame::look(top,unit(n+Z*.5f)));
                for(int j=0;j<8;j++){const float c=j/8.f*tau;const V q{cosf(c),sinf(c),0};g.patch(2,3,[&](float u,float v){Vertex p(q*(13*(.18f+.9f*v))+cross(Z,q)*((u-.5f)*7.5f*sinf(pi*(.18f+.70f*v)))+Z*(2.6f*v),Paint(0xe9eefc,MATTE,.7f),Q{0,0,-4,.10f});p.n.xyz=Z;return p;});}
                g.oval({0,0,1.5f},{4,4,2.6f},Paint(0xe8b04a,MATTE,.8f),8,6);}
            break;}
        case DIALS:for(int k=0;k<3;k++){V o=tall?V{0,660.f-485*k,0}:V{(k-1)*790.f,0,0};thread(g,o+Y*(tall?216.f:330.f));compass(g,Frame::look(o,unit(V{.06f*(1-k),.10f,1})),tall?195:300,want(k)+.9f*(1-smooth(sat((t-t0("it's not where",C2)+.1f)/.6f)))*(k-1.f)+.25f*(1-ss(0.f,1.f,t-t0("it's not where",C2)))*sinf(t*9+k),false,t);}break;
        case GLASSHOUSE:glasshouse(g,t);break;
        case HOME:house(g,t);break;
        case PIER:pier(g,t,hope(t));{Scope q(g,Frame{{0,-120,300}}.turn(Y,pi));town(g,t);}break;
        default:break;}
    }
    void more(Mesh& g,Where w,float t,bool tall){
        if(w==GLASSHOUSE){pot(g,{0,0,-420},250,270);plant(g,{0,200,-420},grown(t),t,1.05f);
            if(t<ASSMART-.12f-.0101f){const Frame c=canGrip(t);const V from=c.at({250,-50,0});for(int k=0;k<18;k++){const float born=GROWING+.95f+k*.115f,u=t-born;if(u<0||u>.62f)continue;V o=from+V{150*u,-60*u-1600*u*u,18.f*((k%3)-1)};if(o.y<250)continue;Frame f=Frame{o}.turn(Z,u*3*((k&1)?1:-1));art.flat(g,art.digit[(k*7+3)%10],f,.34f,5);}}}
        else if(w==PIER)banner(g,t);
        else if(w==LITTLE)passing(g,t,t>C2?t0("oh",C2+14):t0("oh",C1+14),t>C2?3:2);
        else if(w==PASSED)passing(g,t,t0("oh",C3+14)-1.5f,1,true);
        else if(w==ABROAD&&t>ASK-SEEN-.0101f&&t<KNOWING-SEEN-.0101f){const float in=enter(t,ASK+.12f,.5f,.4f);V o=QUESTION+Y*((1-in)*1500-60);for(int k=0;k<3;k++){float a=k*tau/3+.5f;g.rod(o+V{205*sinf(a),70,205*cosf(a)},o+Y*620,2.4f,Paint(0xd8c8a0,CLOTH,.9f),5);}thread(g,o+Y*620);Scope q(g,Frame{o}.turn(X,.34f));nest(g,{},200,4,0,44,1e3f,80,t);}
        (void)tall;
    }
    // In a tall picture two rows, like the two lines they're sung on: two three five seven, then four six, each with room for its sum above.
    static V rowAt(int k,bool tall){const float x=!tall?(k-2.5f)*535:k<4?(k-1.5f)*480:(k-4.5f)*820,z=!tall?120.f:k<4?-400.f:815.f;return {x,ground(x,z),z};}
    static float rowR(int k,bool tall){return !tall?208.f:k<4?152.f:190.f;}
    float rowWhen(int k)const{const char* n[6]={"two","three","five","seven","four","six"};return t0(n[k],TWO-.1f);}
    static V ageAt(int k,bool tall){const V w[4]={{-1750,0,150},{-900,0,20},{60,0,-60},{1320,0,-180}},n[4]={{-560,0,560},{430,0,330},{-420,0,-240},{430,0,-900}};return tall?n[k]:w[k];}
    static V starAt(int k,bool tall){if(tall){const V p[5]={{-640,2650,0},{560,2150,0},{-560,1450,0},{600,850,0},{-420,130,0}};return p[k];}const V p[5]={{-2050,1150,0},{-1060,640,0},{-20,1240,0},{1010,660,0},{2060,1140,0}};return p[k];}
    float starWhen(int k)const{const char* n[5]={"two","three","five","seven","eleven's"};return t0(n[k],TWOAND-.1f);}
    void worlds(Mesh& g,float t,bool tall)const{
        auto at_=[&](float x,float y,float z){return tall?V{x*.56f,y*1.35f-350,z}:V{x,y,z};};
        const V a=at_(-1700,1350,-500),b=at_(1500,420,-100),c=at_(250,2000,-2600),d_=at_(-650,-250,-1500),e=at_(3000,2300,-3600);
        ringed(g,a,720,rgb(0x6fa9b8),rgb(0xf0d9b0));thread(g,a+Y*700);
        ball(g,b,640,rgb(0xb06a86),rgb(0x6a4a86),8,.2f);thread(g,b+Y*640);{Scope s(g,Frame{b}.turn(Z,-.12f));spire(g,{-230,560,120},620,110,rgb(0xf0c0a0),{1.f,.8f,.5f});parasol(g,{190,570,150},520,280,rgb(0x8fd0c4),rgb(0x5a4a7a));spire(g,{420,430,120},380,80,rgb(0x9ab8e8),{1.f,.7f,.4f},1,5);}
        ball(g,c,520,rgb(0xe0b45a),rgb(0xb87838),3,.9f);thread(g,c+Y*520);ball(g,d_,330,rgb(0x5a9a78),rgb(0x2f6a78),5,.1f);thread(g,d_+Y*330);{Scope s(g,Frame{d_});parasol(g,{0,310,40},360,190,rgb(0xe8825a),rgb(0x4a3a6a));}ringed(g,e,560,rgb(0x9a8ad0),rgb(0xe8c0d0));thread(g,e+Y*540);
        Dice q{17};q();for(V o:{a,b,c,d_,e})for(int k=0;k<9;k++){float u=q()*2.2f-1.1f,v=q()*1.6f-.8f;const float r=o.x==a.x?720:o.x==b.x?640:o.x==c.x?520:o.x==d_.x?330:560;V n{sinf(u)*cosf(v),sinf(v),cosf(u)*cosf(v)};spark(g,o+n*(r*1.03f),9,V{1.9f,1.25f,.5f}*(.7f+.3f*sinf(t*2+k)));}
    }
    void vessels(Mesh& g,Where w,int cast_bits,float t){
        if(w==SEA||w==DIAL||w==FLEET){for(int k=0;k<3;k++)if(cast_bits&bit(CM+k)){Frame f=vessel(k,w,t);ship(g,f,hull(k),t,steer(t),want(k)+.02f*steer(t));Scope s(g,f);cargo(g,k);}}
        else if(w==BLUE||w==BLUEDIAL||w==SKETCH){Frame f=vessel(0,SEA,t);ship(g,f,GROWN,t,steer(t)*1.2f,-.35f);if(w==SKETCH){const float n=t0("it could know",C3),b=t0("and never build",C3);Scope s(g,f);sketch(g,{980,1980,260},1.75f,sat((t-n-.05f)/1.7f),sat((t-b-.25f)/2.3f),t);}}
        else if(w==CREST){const bool two=t>C2;for(int k=0;k<(two?3:1);k++){const float from=two?t0("they're not aiming",C2):t0("they're not aiming",C1),u=t-from,s=k==1?-1.f:1.f;const V o{s*(-2900+(k==2?430.f:520.f)*u)+(k==2?900.f:0.f),1550+520.f*k,-6200-1500.f*k};
                Frame f{o};if(s<0)f=f.turn(Y,pi);mini(g,f,.58f,[&](Mesh& q){ship(q,Frame{{0,-500,0}},hull(k),t,0,want(k));});auto path=[=](float q){return V{o.x-s*(900+q*2600),o.y+30*sinf(q*9-t*2),o.z};};wake(g,[&](float q){return path(1-q);},1,1,k==0?V{.45f,1.3f,1.05f}:k==1?V{1.5f,.85f,.55f}:V{.95f,.75f,1.6f},16);}}
        else if(w==PIER){const Frame f=passer(t);mini(g,f,.62f,[&](Mesh& q){ship(q,Frame{},GROWN,t,steer(t),-.35f);});}
        else if(w==HILL&&t>t0("never here",C3+18)-.2f&&t<FIGURE-1.46f){const float u=(t-t0("never here",C3+18)+.2f)*.30f;const float high=aspect<1?3600.f:2650.f;auto path=[=](float q){return V{-5200+9800*q,high+1500*sinf(q*2.2f),-15000};};wake(g,path,u+.25f,.42f,cherenkov(2.6f),46);}
    }
    void cargo(Mesh& g,int k)const{ // what they're really carrying, and a crate nobody has opened
        Craft c(g);const float y=Deck::Y0;const V o{-760,y,0};
        c.box({-1010,y+110,250},{400,220,230},8,c.oak);art.flat(g,art.unused,Frame{{-1010,y+40,368}},.62f,6);
        Dice d{uint32_t(k*7+3)};d();for(int i=0;i<13;i++){const float x=-560+(i%5)*-105+40*d.sym(),z=-150+110*(i/5)+30*d.sym(),yy=y+70+(i/5)*30;Frame f=Frame{{x,yy,z}}.turn(Y,.7f*d.sym()).turn(X,-.35f);
            if(k==0)art.flat(g,art.spiral,f,.42f,26);
            else if(k==1){V p=f.o+Y*40;ball(g,p,70,rgb(i&1?0xe8a05a:0x5ab0a8),rgb(0xf6e4c0),i+2);}
            else{spire(g,f.o-Y*60,300,58,rgb(i&1?0xb7a4e6:0xe6c98a),{.7f,1.f,.9f},1,5);}}
        (void)o;
    }
    // ================================================================ the words
    void words(Mesh& g,Where w,float t,bool tall)const{
        switch(w){
        case HILL:
            if(t>TITLE-.02f&&t<LYING-SEEN-.0101f){const float mm=tall?1.62f:2.75f,a=enter(t,TITLE+.10f,.55f,.35f),b=enter(t,TITLE+.75f,.45f,.35f);V o{0,(tall?2250.f:1660.f)+(1-a)*2600,-900};art.flat(g,art.title,Frame{o},mm,26);for(int s:{-1,1})g.rod(o+V{s*560*mm,200*mm,0},o+V{s*560*mm,6000,0},3.5f,Paint(0xd8c8a0,CLOTH,.9f),6);
                if(b>0)tag(g,art.number,{0,tall?1870.f:1290.f,-860},tall?1.05f:1.15f,b,t);}
            if(t>THATSJUST-.3f&&t<THEIRNEST-SEEN-.0101f)note(g,art.hoping,{0,tall?1060.f:880.f,-600},.46f,.84f,THATSJUST+.15f,t,.012f);
            if(t>IFTHEY-SEEN-.0101f&&t<ONTHEIR-SEEN-.0101f){note(g,art.built,{tall?0.f:-480.f,tall?1480.f:1010.f,-600},.38f,.80f,IFTHEY+.15f,t,.012f);note(g,art.nobody,{tall?60.f:610.f,tall?1130.f:930.f,-560},.32f,.68f,BUTDONT+.05f,t,-.015f);}
            if(t>LAST+2.6f){const float a=enter(t,LAST+3.2f,.7f,.2f),mm=tall?1.62f:2.4f;art.flat(g,art.title,Frame{{0,(tall?4420.f:3350.f)+(1-a)*3600,-900}},mm,26);}
            break;
        case TALE:if(t>IF-SEEN-.0101f)note(g,art.prime,{0,tall?520.f:345.f,40},.34f,.72f,PRIME_-.10f,t,.01f);break;
        case ROW:{for(int k=0;k<6;k++){V o=rowAt(k,tall);const float R=rowR(k,tall);art.flat(g,art.count[k],Frame{{o.x,ground(o.x,o.z+R*1.64f)+4,o.z+R*1.64f}}.turn(X,-.30f),!tall?.80f:k<4?.70f:.86f,16);}
            for(int k:{4,5}){V o=rowAt(k,tall);note(g,k==4?art.four:art.six,o+V{0,tall?190.f:330.f,-60},.135f,.275f,rowWhen(k)+.05f,t,k==4?.02f:-.02f);}break;}
        case PICTURE:note(g,art.pictured,{tall?0.f:1430.f,tall?2300.f:760.f,300},.24f,.55f,SURELY+.7f,t,-.02f);break;
        case ABROAD:if(t>KNOWING-SEEN-.0101f){note(g,art.knows,{tall?-360.f:-690.f,tall?1290.f:640.f,40},.27f,.46f,KNOWING+.05f,t,.02f);note(g,art.cares,{tall?370.f:690.f,tall?1190.f:640.f,40},.27f,.46f,CARING-.05f,t,-.02f);}break;
        case CREST:{const V p{PENNANT_X,ground(PENNANT_X,-1240),-1240};g.rod(p,p+Y*1500,15,Paint(0x9a6a40,WOOD,.6f),12);const float mm=PENNANT_MM;art.flat(g,art.pennant,Frame{p+V{art.pieces[art.pennant].w*mm*.5f+16,1475-art.pieces[art.pennant].h*mm,6}}.turn(Y,.10f*sinf(t*1.3f)),mm,6);break;}
        case FORTY:note(g,art.ninetyone,{0,tall?420.f:180.f,tall?-1500.f:-1150.f},.30f,.70f,THIRTEEN+.75f,t,.01f);break;
        case WIND:note(g,art.wind,{0,tall?2060.f:1330.f,-260},.26f,.56f,t0("the winds the same",CLEVER)-.05f,t,.01f);break;
        case ORRERY:note(g,art.third,{SUN.x+3300,tall?760.f:548.f,100},.17f,.34f,t0("number three",BLUEW)-.05f,t,.02f);break;
        default:break;}
    }
};
struct Crew:Show { // the three captains on a bench
    NestArt art;Score S{"correct-nest"};vector<Part> parts;const Fur* looks[3]={&MINT,&PEACH,&IRIS};
    Crew(){white=art.blank_();for(int k=0;k<3;k++){parts.emplace_back(ADA,S,-1,1.f+k);auto& p=parts.back();fledge(p,looks[k]->under);p.place(-5,{(k-1)*700.f,0,0},k==0?.3f:k==1?0.f:-.3f);
        p.at(-1).arms(DOWN).face(CALM).look({0,900,4000}).over(.1f);p.at(.6f).arms(WELCOME).face(DELIGHT).over(.4f);p.at(1.6f).left(ALOFT).right(HIP).face(BEAM).over(.4f);p.at(2.6f).arms(SHRUG).face(ARCH).over(.4f);p.at(3.6f).left(HEART).right(DOWN).face(TENDER).over(.4f);}}
    float duration()const override{return 14;}int cast()const override{return 4;}int shot(float t)override{return int(t);}
    void build(Mesh& g,int k,float t)override{if(k==3){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*9000,v*4000-10,-1100},Paint(0x3a4560),Q{},Z);});g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*9000,0,1100-v*2200},Paint(0x3f5a48),Q{},Y);});return;}furry(g,parts[k],*looks[k],fmodf(t,5));}
    Lens lens(float t)override{Lens l;l.target={0,520,0};l.eye={0,700,4300};l.width=2500;l.focus=4300;l.aperture=2;if(t>=5){int k=int(t-5)%3;V p{(k-1)*700.f,700,0};l.target=p;l.eye=p+(t>8?V{1500,60,500}:V{0,30,1900});l.width=760;l.focus=1900;}return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.45f,.6f,.75f}),{1.5f,1.42f,1.3f},{0,600,0},1800);r.light.skyRGB={.26f,.29f,.38f};r.light.rimRGB={.6f,.8f,1.2f};return r.light;}
};
} // namespace jf::numbers
