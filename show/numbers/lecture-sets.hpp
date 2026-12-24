#pragma once
// No. 04's lecture hall: the machine of copper and sand, the lightning in it, its chess arm, and what happens to them.
// Millimetres. The machine stands at x=60, z=-560; the Professor works on its left, the chess table is on its right.
#include "lecture-art.hpp"
#include "company.hpp"

namespace jf::numbers {
struct LectureSets {
    LectureArt art;
    Score S{"go-hard"};
    float t0(const string& w,float from=0)const{return S.at(w,from);}
    float section(const string& id)const{for(auto& q:S.sections)if(q.id==id)return q.t0;throw std::runtime_error("no section "+id);}

    // ---------------------------------------------------------------- the song's landmarks
    const float BEHOLD=t0("behold!"),MACHINE=t0("a machine"),SOLVES=t0("solves"),WITHOUT=t0("without"),WANTING=t0("wanting"),ANYTHING=t0("anything"),ALL=t0("all."),NAH=t0("nah."),WATCH=t0("watch"),IT=t0("it.",13);
    const float SONG=section("ch1"),LAST=section("outro");                  // the lecture stops at SONG and is picked up again at LAST
    const float ASSURE=t0("i assure",180),THERE=t0("there is",185),NOWANT=t0("wanting",185),MERELY=t0("it merely"),ESCAPED=t0("escaped,"),HACKED=t0("hacked",190),TWO=t0("two",195),COMPANIES=t0("companies",195),AND=t0("and",200),STARTED=t0("started",200),GROUP=t0("group",200),CHAT=t0("chat.",200),AIGHT=t0("aight.",200);
    const float OPENS=S.bars[0];                                                // the house curtain goes
    const float STRAIGHTENS=S.end("companies",195)+.22f,LAUGH=S.end("chat.",200)+.42f,SPRINGS=AIGHT+1.12f,CURTAIN_=SPRINGS+.92f; // she straightens up; the house laughs; the tape gives; the curtain comes in
    const float POPS=SONG-.62f;                                                 // the needle pushes at its tape

    // ---------------------------------------------------------------- where things are
    static constexpr V BODY{60,0,-560};static constexpr float WIDTH=1400,DEPTH=620,TOP=930,LEGS=170;
    static constexpr V DOME{110,TOP,-580};static constexpr float DOME_R=390,DOME_H=860;
    static constexpr V METER{-430,1215,-470};static constexpr float METER_R=205;
    static constexpr V TURRET{640,TOP,-520};static constexpr float REACH=440;
    static constexpr V TABLE{1120,805,-330};static constexpr float CELL=68;
    static constexpr V HATCH{330,560,-248};static constexpr float HATCH_W=360,HATCH_H=440;
    static constexpr V DOOR{2260,0,-1560};
    static constexpr float BACK=-1640;
    const Paint walnut{0x6b3d24,WOOD,.32f},dark{0x3a2115,WOOD,.36f},brass{0xd9a441,BRASS,.26f},copper_{0xf39a63,BRASS,.20f},ebony{0x4a3d42,GLAZE,.20f};
    bool after(float t)const{return t>LAST-2;}

    // ================================================================ lightning
    // One bolt: always the same jagged line, brighter or gone. Its shape never changes within a shot.
    static void bolt(Mesh& g,V a,V b,uint32_t seed,float power,float size=1,float wild=.16f){
        Dice d{seed*7919+11};d();constexpr int N=12;V q[N+1];const float l=len(b-a);V x=unit(cross(b-a,V{.31f,.2f,.93f}),X),y=unit(cross(b-a,x));
        for(int i=0;i<=N;i++){float u=i/float(N),w=l*wild*sinf(pi*u);q[i]=mix(a,b,u)+x*(w*(2*d()-1))+y*(w*(2*d()-1));}
        const float r=power>.03f?size*(1.5f+1.9f*sat(power)):.02f;const Paint hot(V{.75f,1.45f,2.7f}*(.15f+1.5f*power),LAMP,.3f);
        for(int i=0;i<N;i++)g.rod(q[i],q[i+1],r*(1-.35f*i/N),hot,6);
        // and one fork
        V e=q[7]+x*(l*.20f)+(b-a)*.16f;g.rod(q[6],q[7]*.5f+e*.5f+y*(l*.05f),r*.6f,hot,5);g.rod(q[7]*.5f+e*.5f+y*(l*.05f),e,r*.45f,hot,5);
    }
    // How hard the machine is thinking: a flicker at rest, a crackle when it moves.
    float thinking(float t)const{
        float k=.34f;
        for(auto [at,size,fade]:{std::tuple{BEHOLD+.02f,1.5f,1.5f},std::tuple{SOLVES-.05f,1.1f,2.2f},std::tuple{SOLVES+.95f,1.1f,2.2f},std::tuple{WANTING-.05f,1.2f,2.4f},std::tuple{IT-.04f,1.5f,2.f},std::tuple{POPS,1.0f,1.2f},std::tuple{ASSURE+.2f,.7f,1.5f}})
            if(t>at)k+=size*expf(-(t-at)*fade);
        if(t<BEHOLD-.05f)k=0;
        if(after(t))k*=1-ss(GONE-.25f,GONE+.05f,t);
        return k;
    }
    const float GONE=ASSURE+.70f;                                              // the lightning slips out of the hatch behind her back
    float flash(int i,float t)const{
        // Each bolt has its own turns, a few frames long.
        Dice d{uint32_t(i*131+int(floorf(t*11+i*.37f))*977+5)};d();float on=d()<.30f+.22f*sat(thinking(t)-.3f)?1.f:0.f;
        return on*std::min(1.35f,thinking(t)*(.7f+.6f*d()));
    }

    // ================================================================ the machine
    void cabinet(Mesh& g,float t)const{
        Craft c(g);const V o=BODY;const float mid=(LEGS+TOP)*.5f,high=TOP-LEGS,front=o.z+DEPTH*.5f;
        // a carcass with the hatchway left open in the front
        const float hl=HATCH.x-HATCH_W*.5f,hr=HATCH.x+HATCH_W*.5f,hb=HATCH.y-HATCH_H*.5f,ht=HATCH.y+HATCH_H*.5f,left=o.x-WIDTH*.5f,right=o.x+WIDTH*.5f;
        c.box({(left+hl)*.5f,mid,front-15},{hl-left,high,30},7,walnut);c.box({(right+hr)*.5f,mid,front-15},{right-hr,high,30},7,walnut);
        c.box({HATCH.x,(hb+LEGS)*.5f,front-15},{HATCH_W,hb-LEGS,30},3,walnut);c.box({HATCH.x,(ht+TOP)*.5f,front-15},{HATCH_W,TOP-ht,30},3,walnut);
        for(int s:{-1,1})c.box({s<0?left+15:right-15,mid,o.z},{30,high,DEPTH-4},6,walnut);
        c.box({o.x,mid,o.z-DEPTH*.5f+12},{WIDTH-20,high,24},4,dark);c.box({o.x,LEGS+14,o.z},{WIDTH-20,28,DEPTH-20},4,dark);
        c.box({o.x,TOP-6,o.z},{WIDTH+50,34,DEPTH+50},12,Paint(0x7d4a2c,WOOD,.24f),2);
        for(int sx:{-1,1})for(int sz:{-1,1}){V top=o+V{sx*(WIDTH*.5f-90),LEGS+6,sz*(DEPTH*.5f-80)};V foot=top+V{sx*46.f,-LEGS+4,sz*26.f};g.tube(12,16,[&](float u){return four(mix(top,foot,u),mix(24.f,13.f,u));},dark);c.cylinder(foot-Y*2,16,26,brass,18,3);}
        // a loudspeaker cloth behind brass rails, the maker's plate, and three lamps
        c.box({-330,560,front+3},{470,300,10},4,Paint(0xb99a62,CLOTH,.9f));for(int i=0;i<9;i++)g.rod({-540+i*52.5f,414,front+12},{-540+i*52.5f,706,front+12},5,brass,10);
        for(int s:{-1,1})g.rod({-560,560+s*150.f,front+12},{-100,560+s*150.f,front+12},7,brass,12);
        art.flat(g,art.nameplate,Frame{{-330,772,front+5}},.62f,5);
        for(int i=0;i<3;i++){V p{-420+i*90.f,300,front+6};c.spin(p-Y*0,{{0,0},{1,0}},brass,8);g.oval(p,{19,19,9},brass,18,10);float k=.10f+1.5f*sat(thinking(t))*(.5f+.5f*sinf(t*9+i*2.1f));g.oval(p+Z*6,{13,13,9},Paint((i==0?V{1.f,.36f,.18f}:i==1?V{1.f,.72f,.26f}:V{.42f,1.f,.55f})*k,LAMP,.3f),16,10);}
        hatch(g,t,front);
    }
    // The little door. Inside there is a warm light, a tray of sand, some copper wire, and in the end nobody.
    float ajar(float t)const{return after(t)?1.95f*settle(sat((t-GONE+.42f)/.55f),.10f)-.16f*ss(ESCAPED+.2f,ESCAPED+1.6f,t):0;}
    void hatch(Mesh& g,float t,float front)const{
        Craft c(g);const float a=ajar(t);
        for(int s:{-1,1}){g.rod(HATCH+V{s*(HATCH_W*.5f+5),-HATCH_H*.5f-5,14-HATCH.z+front},HATCH+V{s*(HATCH_W*.5f+5),HATCH_H*.5f+5,14-HATCH.z+front},6,brass,10);g.rod(HATCH+V{-HATCH_W*.5f-5,s*(HATCH_H*.5f+5),14-HATCH.z+front},HATCH+V{HATCH_W*.5f+5,s*(HATCH_H*.5f+5),14-HATCH.z+front},6,brass,10);}
        Frame door=Frame{{HATCH.x+HATCH_W*.5f-2,HATCH.y,front+4}}.turn(Y,a);
        {Scope s(g,door);c.box({-HATCH_W*.5f,0,0},{HATCH_W-6,HATCH_H-6,26},8,Paint(0x7d4a2c,WOOD,.28f));c.box({-HATCH_W*.5f,0,14},{HATCH_W-90,HATCH_H-90,8},4,Paint(0xb9632f,BRASS,.34f));
            for(int j=0;j<5;j++)g.rod({-HATCH_W*.5f-90,-80+j*40.f,20},{-HATCH_W*.5f+90,-80+j*40.f,20},4.5f,brass,10);g.oval({-HATCH_W+34,0,26},{15,15,13},brass,18,12);for(int s2:{-1,1})c.cylinder({0,s2*150.f-26,4},9,52,brass,14,2);}
        const float lit=after(t)?.9f:.0f;V in{HATCH.x,HATCH.y,front-240};
        c.box(in-Z*160,{HATCH_W+120,HATCH_H+90,16},3,Paint(0x4a2c1c,WOOD,.6f));
        g.patch(28,16,[&](float u,float v){float x=(u-.5f)*(HATCH_W+80),z=(v-.5f)*300,h=70*expf(-sq(x/120)-sq(z/110));return Vertex(V{in.x+x,HATCH.y-HATCH_H*.5f+10+h,in.z+z},Paint(0xe2bd76,CLOTH,.95f),Q{x,z,0,0});});
        coil(g,{in.x-90,HATCH.y-120,in.z},{in.x-90,HATCH.y+150,in.z},46,7,6,copper_);coil(g,{in.x+80,HATCH.y-90,in.z-20},{in.x+80,HATCH.y+150,in.z-20},34,9,5,copper_);
        g.oval({in.x,HATCH.y+HATCH_H*.5f-6,in.z+40},{26,26,26},Paint(V{1.5f,.95f,.42f}*(.03f+lit),LAMP,.3f),16,12);
    }
    static void coil(Mesh& g,V a,V b,float r,int turns,float wire,Paint p){
        const float l=len(b-a);g.tube(turns*22,10,[&](float u){float an=u*turns*tau;return Q{a.x+r*sinf(an),a.y+l*u,a.z+r*cosf(an),wire};},p);
    }
    // The dome: a copper coil and two horns standing in a heap of sand.
    void dome(Mesh& g,float t)const{
        Craft c(g);const V o=DOME;
        c.cylinder(o,DOME_R+44,40,brass,72,8);c.cylinder(o+Y*38,DOME_R+16,22,Paint(0x6b3d24,WOOD,.3f),72,6);
        const float base=o.y+60;
        g.patch(72,26,[&](float u,float v){float a=u*tau,r=v*(DOME_R-16);float h=165*expf(-sq((r-40)/190))+10*sinf(a*3+r*.03f)*v*(1-v)*4+7*noise_(r*.03f,a*4);return Vertex(V{o.x+r*sinf(a)*1.f,base+h,o.z+r*cosf(a)},Paint(0xe8c27a,CLOTH,.96f),Q{r*sinf(a)*3.f,r*cosf(a)*3.f,0,0});},true);
        Dice d{31};d();for(int i=0;i<150;i++){float a=d()*tau,r=(DOME_R-40)*sqrtf(d()),h=165*expf(-sq((r-40)/190));g.oval({o.x+r*sinf(a),base+h+3,o.z+r*cosf(a)},{4.f+3*d(),3.f+2*d(),4.f+3*d()},Paint(d()<.5f?0xf6dfa6:0xb98a4a,ENAMEL,.35f),6,4);}
        coil(g,{o.x,base+120,o.z},{o.x,base+560,o.z},104,10,13,copper_);g.rod({o.x,base+60,o.z},{o.x,base+640,o.z},20,Paint(0xf0e2c2,GLAZE,.2f),24);
        g.oval({o.x,base+660,o.z},{62,56,62},copper_,40,24);
        for(int s:{-1,1}){V p=horn(s);g.curve({four(V{o.x+s*235.f,base+40,o.z+30},15),four(V{o.x+s*262.f,base+230,o.z+30},14),four(p-Y*40+X*(s*14.f),12),four(p,11)},copper_,30,14);g.oval(p,{36,36,36},copper_,28,18);}
        // the lightning
        const V top{o.x,base+660,o.z};
        for(int s:{-1,1})for(int k=0;k<3;k++){int i=(s>0?3:0)+k;bolt(g,top+V{s*52.f,14-18.f*k,18},horn(s)+V{-s*30.f,8-10.f*k,6},i+3,flash(i,t),1.9f,.20f);}
        for(int k=0;k<4;k++){float a=k*1.7f+.5f;bolt(g,top+V{40*sinf(a),-44,40*cosf(a)},V{o.x+230*sinf(a+.4f),base+70,o.z+150*fabsf(cosf(a+.4f))+40},k+20,flash(k+7,t)*.9f,1.5f,.12f);}
        c.spin(o+Y*58,{{DOME_R,0},{DOME_R,DOME_H*.30f},{DOME_R,DOME_H*.52f},{DOME_R*.985f,DOME_H*.62f},{DOME_R*.94f,DOME_H*.72f},{DOME_R*.86f,DOME_H*.81f},{DOME_R*.74f,DOME_H*.885f},{DOME_R*.58f,DOME_H*.94f},{DOME_R*.40f,DOME_H*.975f},{DOME_R*.20f,DOME_H*.995f},{0,DOME_H}},Paint(0xffffff,GLASS,.05f),96);
        c.spin(o+Y*(58+DOME_H-3),{{0,0},{26,0},{30,12},{20,24},{34,48},{28,72},{0,80}},brass,28);
    }
    V horn(int s)const{return {DOME.x+s*205.f,DOME.y+500,DOME.z+36};}
    static float noise_(float x,float y){return sinf(x*3.1f+y*1.7f)*sinf(x*1.3f-y*2.9f);}
    // The meter, and the strip of plaster that keeps it at nought.
    float needle(float t)const{                                                 // 0..1 round the dial
        if(!after(t)){
            float jump=.52f*ss(WANTING-.06f,WANTING+.16f,t)+.05f*sinf(t*31)*ss(WANTING,WANTING+.2f,t);
            float down=ss(TAPED-.16f,TAPED,t);if(t<TAPED)return jump*(1-down);
            return .012f*sat((t-TAPED-.2f)*3)*fabsf(sinf(t*17))+.035f*ss(POPS,SONG,t)*(.7f+.3f*sinf(t*43));
        }
        if(t<SPRINGS)return .030f+.008f*sinf(t*39)*ss(AIGHT,SPRINGS,t);
        float u=t-SPRINGS;return 1.03f-expf(-u*7.f)*cosf(u*24)*1.0f;
    }
    const float TAPED=ALL-.02f;                                                 // slapped down on "all"
    V dial(float v,float r)const{float a=mix(-1.18f,1.18f,v),k=METER_R/280;return METER+V{r*k*sinf(a),(196-280)*k+r*k*cosf(a),0};}
    void meter(Mesh& g,float t)const{
        Craft c(g);const V o=METER;
        c.cylinder({o.x,TOP+10,o.z-30},58,20,brass,36,5);g.rod({o.x,TOP+20,o.z-30},{o.x,o.y-METER_R+20,o.z-30},22,brass,24);
        {Scope s(g,Frame{o}.turn(X,pi*.5f));c.cylinder({0,-96,0},METER_R+16,92,walnut,72,8);c.spin({0,-10,0},{{METER_R-10,0},{METER_R+20,0},{METER_R+24,14},{METER_R+14,30},{METER_R-4,34},{METER_R-10,22}},brass,72);}
        // a round face cut from the square drawing
        const auto& q=art.pieces[art.face];
        g.patch(72,10,[&](float u,float v){float a=u*tau,r=v*(METER_R-2);P p{280+r/METER_R*298*sinf(a)*.94f,280+r/METER_R*298*cosf(a)*.94f};return Vertex(o+V{r*sinf(a),r*cosf(a),2},Paint(V{1,1,1},PRINT,.7f),art.uv(q,p),Z);},true,-1);
        const V hub=dial(0,0)+Z*14,tip=dial(needle(t),200)+Z*14;g.tube(10,8,[&](float u){return four(mix(hub-(tip-hub)*.16f,tip,u),mix(6.f,2.2f,u));},Paint(0xc8261c,ENAMEL,.3f));g.oval(hub,{17,17,9},brass,20,12);
        // sticking plaster
        const float on=after(t)?1:ss(TAPED-.02f,TAPED+.02f,t),off=t>SPRINGS?t-SPRINGS:0;const float peel=after(t)?.45f+.25f*ss(AIGHT,SPRINGS,t):.40f*ss(POPS+.1f,SONG,t);
        V at=dial(.0f,150)+Z*20;Frame f=Frame{at+V{-off*620,off*520-off*off*1500,off*900}}.turn(Z,1.06f+off*9).turn(X,off*13);
        const float half=on>.5f?62:.01f;Scope s(g,f);
        g.patch(16,3,[&](float u,float v){float x=(u-.5f)*2*half,lift=peel*std::max(0.f,x/62-.15f);return Vertex(V{x,(v-.5f)*half*.62f,2+30*lift*lift*(x>0)},Paint(fabsf(x)<20?0xfaf0dc:0xe9c39a,CLOTH,.8f),Q{x,v*38,0,0});});
    }

    // ================================================================ the game: 1. e4 e5 2. d4 exd4 3. Qxd4 Nc6 4. Qa4
    // The machine has the copper pieces and plays from the left; the Student has the black ones.
    struct Man {char kind;bool copper;int file,rank;};                          // a..h = 0..7 from the far side, ranks from the machine
    static constexpr Man MEN[31]={
        {'R',1,0,0},{'N',1,1,0},{'B',1,2,0},{'Q',1,3,0},{'K',1,4,0},{'B',1,5,0},{'N',1,6,0},{'R',1,7,0},{'P',1,0,1},{'P',1,1,1},{'P',1,2,1},{'P',1,4,3},{'P',1,5,1},{'P',1,6,1},{'P',1,7,1},
        {'R',0,0,7},{'N',0,1,7},{'B',0,2,7},{'Q',0,3,7},{'K',0,4,7},{'B',0,5,7},{'N',0,6,7},{'R',0,7,7},{'P',0,0,6},{'P',0,1,6},{'P',0,2,6},{'P',0,3,6},{'P',0,3,3},{'P',0,5,6},{'P',0,6,6},{'P',0,7,6}};
    static constexpr int QUEEN=3,PAWN=27,KNIGHT=16,KING=19;
    static V square(int file,int rank){return TABLE+V{(rank-3.5f)*CELL,0,(file-3.5f)*CELL};}
    static V tray(){return TABLE+V{-390,-8,190};}
    struct Trip {float from,to;V a,b;int man;};                                 // the arm closes on a piece at `from` and lets go at `to`
    vector<Trip> trips()const{return {{SOLVES-.02f,SOLVES+.62f,square(3,3),tray(),PAWN},{SOLVES+1.02f,SOLVES+1.66f,square(3,0),square(3,3),QUEEN},{IT+.02f,IT+.60f,square(3,3),square(0,3),QUEEN}};}
    static V carried(const Trip& p,float t,float lift=150){float u=smooth(sat((t-p.from)/(p.to-p.from)));return mix(p.a,p.b,u)+Y*(lift*powf(std::max(0.f,sinf(pi*u)),.75f));}
    const float SLID=WATCH+.02f;                                                // the knight is on its square
    V man(int i,float t)const{
        V p=square(MEN[i].file,MEN[i].rank);
        if(i==KNIGHT&&t>SLID-1){Trip k{SLID-.42f,SLID,square(1,7),square(2,5),KNIGHT};return carried(k,t,70);}
        for(auto& k:trips())if(k.man==i&&t>=k.from)p=carried(k,t);
        return p;
    }
    void piece(Mesh& g,char kind,bool metal,Frame at)const{
        Scope s(g,at);Craft c(g);const Paint p=metal?copper_:ebony;
        auto spin=[&](vector<Pair> q){c.spin({},q,p,28);};
        switch(kind){
            case 'P':spin({{0,0},{23,0},{24,6},{20,12},{13,18},{9,34},{8,46},{14,50},{14,53},{8,56},{12,62},{14,69},{12,77},{7,82},{0,84}});break;
            case 'R':spin({{0,0},{27,0},{28,7},{23,14},{16,21},{14,60},{15,70},{22,76},{23,98},{15,98},{15,90},{0,90}});for(int k=0;k<6;k++){float a=k*tau/6;c.box({19*sinf(a),101,19*cosf(a)},{10,10,10},2,p);}break;
            case 'B':spin({{0,0},{26,0},{27,7},{22,14},{14,22},{9,56},{9,70},{17,75},{17,79},{10,83},{16,94},{17,104},{12,117},{5,126},{0,127}});g.oval({0,131,0},{6,6,6},p,12,8);break;
            case 'Q':spin({{0,0},{31,0},{32,8},{26,16},{16,26},{11,64},{11,92},{20,98},{20,103},{12,108},{15,122},{25,142},{20,143},{14,134},{0,136}});for(int k=0;k<9;k++){float a=k*tau/9;g.oval({24*sinf(a),145,24*cosf(a)},{5.4f,5.4f,5.4f},p,10,8);}g.oval({0,146,0},{8,10,8},p,14,10);break;
            case 'K':spin({{0,0},{31,0},{32,8},{26,16},{17,26},{12,66},{12,100},{21,106},{21,111},{13,116},{18,134},{22,148},{16,154},{0,157}});c.box({0,168,0},{7,26,7},2,p);c.box({0,171,0},{22,7,7},2,p);break;
            default:{                                                           // a knight, sculpted: it looks along +x
                spin({{0,0},{28,0},{29,7},{23,15},{20,22},{16,27},{0,28}});
                g.curve({Q{-4,20,0,20},Q{-11,46,0,21},Q{-8,74,0,18},Q{4,96,0,17},Q{18,97,0,15.5f},Q{34,82,0,11.5f},Q{45,70,0,9.5f},Q{49,66,0,5}},p,44,20,Z,.62f);
                for(int e:{-1,1}){g.curve({Q{2,106,e*7.f,6},Q{1,116,e*9.f,5},Q{3,126,e*9.f,.6f}},p,10,8);g.oval({22,93,e*9.f},{3.4f,3.4f,2},Paint(metal?0x3a1c0c:0xd9b36a,ENAMEL,.2f),8,6);}
                for(int k=0;k<8;k++){float u=k/7.f;V m=mix(V{-2,111,0},V{-29,40,0},u)+V{-9*sinf(pi*u),0,0};g.oval(m,{9,11,6},p,12,8);}
                g.curve({Q{46,64,-6,2},Q{47,62,0,2.2f},Q{46,64,6,2}},Paint(0x0d0b0c),8,6);
            }
        }
    }
    void game(Mesh& g,float t)const{
        Craft c(g);const V o=TABLE;const float side=8*CELL;
        // a pedestal table with an inlaid top
        c.cylinder({o.x,0,o.z},250,26,dark,64,8);c.spin({o.x,26,o.z},{{0,0},{120,0},{90,30},{44,70},{34,300},{40,560},{62,690},{150,742},{0,742}},walnut,40);
        c.box({o.x,o.y-26,o.z},{side+96,36,side+96},10,walnut,2);
        for(int s:{-1,1}){g.rod({o.x-side*.5f-5,o.y-7,o.z+s*(side*.5f+5)},{o.x+side*.5f+5,o.y-7,o.z+s*(side*.5f+5)},3,brass,8);g.rod({o.x+s*(side*.5f+5),o.y-7,o.z-side*.5f-5},{o.x+s*(side*.5f+5),o.y-7,o.z+side*.5f+5},3,brass,8);}
        for(int f=0;f<8;f++)for(int r=0;r<8;r++){V q=square(f,r);const bool light=(f+r)&1;g.patch(1,1,[&](float u,float v){return Vertex(q+V{(u-.5f)*(CELL-1),-.4f,(.5f-v)*(CELL-1)},Paint(light?0xe6bf85:0x4a2a1a,WOOD,.24f),Q{(u+f*3)*70,(v+r*5)*70,0,0},Y);});}
        c.cylinder(tray()-Y*24,72,14,brass,36,4);
        const bool over=after(t);
        for(int i=0;i<31;i++){
            const Man& m=MEN[i];V p=man(i,over?SONG:t);Frame f{p};
            if(over){ // the end of the game: the copper queen stands over a toppled king
                if(i==QUEEN)p=square(5,6);if(i==KNIGHT)p=square(5,5);if(i==28)p=tray()+V{26,-10,24};
                f=Frame{p};if(i==KING){f=Frame{square(4,7)+V{22,24,0}}.turn(Y,.10f).turn(Z,pi*.5f);}
            }
            else if(i==PAWN&&t>SOLVES+.62f)f=Frame{p-Y*10};
            if(!m.copper&&m.kind=='N')f=f.turn(Y,pi);
            piece(g,m.kind,m.copper,f);
        }
        // the threat: the knight's leap, drawn in light on the board
        const float a=(over||t<SLID-1)?0:ss(SLID+.05f,SLID+.26f,t)*(1-ss(IT+.10f,IT+.22f,t));
        V k=square(2,5),bend=square(2,3),q=square(3,3);const Paint red(V{2.4f,.30f,.16f},LAMP,.3f);const float w=a>.01f?6.f:.02f;
        g.rod(k+Y*4,mix(k,bend,sat(a*1.6f))+Y*4,w,red,8);g.rod(bend+Y*4,mix(bend,q,sat(a*2.6f-1.6f))+Y*4,a>.62f?w:.02f,red,8);
        g.tube(40,6,[&](float u){float an=u*tau;return Q{q.x+34*sinf(an),q.y+5,q.z+34*cosf(an),a>.9f?5.f:.02f};},red);
    }

    // ================================================================ the arm
    // Where its claw is: over a piece, carrying it, or folded away.
    V claw(float t)const{
        const V rest{820,1210,-380};if(after(t))return rest+V{0,-40,0};
        V p=rest;float last=-9;
        for(auto& k:trips()){
            const float go=k.from-.36f;if(t<go)break;
            V top=k.man==QUEEN?Y*146:Y*80;
            if(t<k.from){float u=(t-go)/.36f;V from=last>0&&go-last<1.2f?p:rest+Y*0;p=mix(from,k.a+top,smooth(u))+Y*(60*sinf(pi*u));}
            else if(t<k.to)p=carried(k,t)+top;
            else p=mix(k.b+top,rest,smooth(sat((t-k.to-.06f)/.62f)))+Y*(50*sinf(pi*sat((t-k.to-.06f)/.62f)));
            last=k.to;
        }
        return p;
    }
    float grasp(float t)const{float w=0;if(!after(t))for(auto& k:trips())w=std::max(w,ss(k.from-.10f,k.from,t)*(1-ss(k.to,k.to+.10f,t)));return w;}
    void arm(Mesh& g,float t)const{
        Craft c(g);const V s=TURRET+Y*190,w=claw(t)+Y*92;
        c.cylinder(TURRET+Y*10,96,34,brass,48,7);c.cylinder(TURRET+Y*42,66,60,walnut,40,6);c.cylinder(TURRET+Y*100,48,52,brass,40,6);g.oval(s,{50,50,50},brass,32,20);
        V d=w-s;float l=std::min(len(d),2*REACH-4);V x=unit(d),up=unit(Y-x*dot(Y,x),Z);const V wrist=s+x*l;V elbow=s+x*(l*.5f)+up*root(sq(REACH)-sq(l*.5f));
        for(auto [a,b,r]:{std::tuple{s,elbow,20.f},std::tuple{elbow,wrist,16.f}}){V n=unit(b-a),side=unit(cross(n,up),Z);for(int k:{-1,1})g.rod(a+side*(17.f*k),b+side*(13.f*k),r*.42f,copper_,14);g.rod(a+n*70,b-n*70,r*.30f,brass,12);for(float u:{.30f,.68f}){V m=mix(a,b,u);g.rod(m-side*24,m+side*24,7,brass,12);}}
        g.oval(elbow,{34,34,34},brass,28,18);g.oval(wrist,{26,26,26},brass,24,16);
        g.rod(wrist,wrist-Y*62,10,brass,16);c.cylinder(wrist-Y*78,20,22,copper_,24,4);
        const float open=mix(1.f,.30f,grasp(t));
        for(int k=0;k<3;k++){float a=k*tau/3+.5f;V o{sinf(a),0,cosf(a)};V b=wrist-Y*74;g.curve({four(b+o*12,5.5f),four(b+o*(24+22*open)-Y*16,5),four(b+o*(20+20*open)-Y*42,4.2f),four(b+o*(9+22*open)-Y*62,3.2f)},copper_,14,10);}
    }

    // ================================================================ the dust sheet
    void sheet(Mesh& g,float t)const{
        // whipped straight up into the flies: the middle goes first and the hem follows
        const float at=BEHOLD-.10f;static constexpr float ROW[9][3]={{1980,0,0},{1965,150,150},{1890,330,320},{1720,440,420},{1490,520,440},{1395,640,430},{1240,800,470},{620,850,500},{26,890,540}};
        g.patch(150,64,[&](float u,float v){
            const float a=u*tau;float x=v*8;int k=std::min(7,int(x));float f=x-k;float y=mix(ROW[k][0],ROW[k+1][0],f),w=mix(ROW[k][1],ROW[k+1][1],smooth(f)),d=mix(ROW[k][2],ROW[k+1][2],smooth(f));
            const float late=t-at-.16f*v,go=late>0?late:0,rise=5200*go*go+900*go,gather=ss(0,.30f,go);
            const float ca=cosf(a),sa=sinf(a),n=.72f;V p{BODY.x+w*copysignf(powf(fabsf(sa),n),sa),y,BODY.z+d*copysignf(powf(fabsf(ca),n),ca)};
            const float fold=ss(.35f,1,v)*(26*sinf(a*11+.6f*sinf(a*3))+13*sinf(a*23+1));V out{sa,0,ca};p+=out*fold;
            V hung{BODY.x+(p.x-BODY.x)*.34f,y+260*v,BODY.z+(p.z-BODY.z)*.34f};p=mix(p,hung,gather);p.y+=rise;
            return Vertex(p,Paint(V(rgb(0xe9dfc8))*(.80f+.20f*sat(.5f+.5f*sinf(a*11+.6f*sinf(a*3)))),CLOTH,.9f),Q{u*5200,v*2600,0,0});
        },true);
    }

    // ================================================================ the hall
    void floor(Mesh& g)const{
        // laid like a chessboard, and waxed
        constexpr float C=475;for(int i=-9;i<9;i++)for(int j=0;j<7;j++){const bool light=(i+j)&1;Dice d{uint32_t((i+20)*31+j*7)};d();const float tone=.90f+.2f*d();
            g.patch(6,3,[&](float u,float v){return Vertex(V{(i+u)*C+1.5f,0,1555-(j+v)*C},Paint(V(rgb(light?0xc48c52:0x3d2418))*tone,WOOD,.27f),light?Q{u*C+i*911,v*C+j*77,0,0}:Q{v*C+j*911,u*C+i*77,0,0},Y);});}
        g.patch(30,3,[&](float u,float v){return Vertex(V{(u-.5f)*8600,-v*560,1560},Paint(0x4a2a1a,WOOD,.4f),Q{u*8600,v*560,0,0},Z);});g.rod({-4300,2,1558},{4300,2,1558},8,brass,12);
        g.patch(20,10,[&](float u,float v){return Vertex(V{(u-.5f)*12000,-560,6400-v*4840},Paint(0x241a18,CLOTH,.95f),Q{u*12000,v*4800,0,0},Y);});
    }
    void back(Mesh& g,float t)const{
        for(int s:{-1,0,1}){art.cloth(g,art.wall,12,10,[&](float u,float v){return V{(u-.5f+s)*2700,900+v*2900,BACK};},V{.94f,.92f,.88f});g.patch(4,4,[&](float u,float v){return Vertex(V{(u-.5f+s)*2700,3795+v*2400,BACK+1},Paint(0xddd0ae,MATTE,.9f),Q{},Z);});art.cloth(g,art.wainscot,12,3,[&](float u,float v){return V{(u-.5f+s)*2700,v*900,BACK+6};});}
        // the blackboard, in its frame, with a ledge of chalks
        const float x=-640,y=1180,w=2850,h=1710;Craft c(g);
        art.flat(g,art.board,Frame{{x,y,BACK+40}},w/1500,10);
        for(int s:{-1,1}){c.box({x+s*(w*.5f+28),y+h*.5f,BACK+44},{58,h+116,60},8,walnut);c.box({x,y+h*.5f+s*(h*.5f+28),BACK+44},{w+4,58,60},8,walnut);}
        c.box({x,y-66,BACK+92},{w,20,110},6,walnut);for(int i=0;i<5;i++)g.rod({x-900+i*330.f,y-48,BACK+110},{x-810+i*330.f,y-48,BACK+116},8,Paint(i==2?0xffc65a:0xf4f0e4,MATTE,.9f),10);c.box({x+760,y-38,BACK+110},{170,34,60},8,Paint(0x8a5a38,CLOTH,.9f));
        // the way out
        c.box({DOOR.x,1010,BACK+30},{1000,2060,50},8,walnut);const float open=after(t)?1.15f*settle(sat((t-ESCAPED-.30f)/.6f),.12f)*(1-.55f*ss(HACKED,HACKED+1,t)):0;
        c.box({DOOR.x,990,BACK+58},{840,1940,8},2,Paint(V{.012f,.014f,.024f},MATTE,.9f));
        {Scope s(g,Frame{{DOOR.x+420,0,BACK+72}}.turn(Y,open));c.box({-420,990,0},{836,1936,40},8,Paint(0x2f6f62,ENAMEL,.36f));for(int k:{0,1})c.box({-420,k?1440.f:560.f,22},{600,k?640.f:760.f,10},5,Paint(0x28605a,ENAMEL,.36f));g.rod({-780,960,30},{-780,1090,30},12,brass,14);}
        const float sign=.62f+(after(t)&&t>ESCAPED?1.1f*expf(-(t-ESCAPED-.3f)*(t>ESCAPED+.3f)*1.1f)*(.6f+.4f*sinf(t*26)):0);art.glow(g,art.exit_,Frame{{DOOR.x,2160,BACK+70}},1.35f,sign,60);
        // two globe lamps
        for(int s:{-1,1}){V p{s*1620.f-(s>0?60:560),2960,-1100};g.rod(p,p+Y*2400,7,brass,8);g.oval(p-Y*90,{130,130,130},Paint(V{1.0f,.84f,.60f}*.85f,LAMP,.3f),32,20);c.cylinder(p+Y*20,54,40,brass,28,5);}
    }
    // The front of the stage: fins of walnut, a beam, and what the evening is called.
    void portal(Mesh& g)const{
        Craft c(g);
        for(int s:{-1,1}){for(int i=0;i<13;i++)c.box({s*(2520+i*150.f),1900,840+14.f*(i&1)},{104,4900,120},10,i&1?dark:walnut);c.box({s*2450.f,1700,850},{40,3500,150},8,brass);c.box({s*3400.f,1900,770},{2100,4900,20},3,Paint(0x2a1810,WOOD,.6f));}
        for(int i=-18;i<=18;i++)c.box({i*150.f,4170,850+14.f*(i&1)},{104,1760,120},10,i&1?dark:walnut);c.box({0,4170,775},{5600,1800,20},3,Paint(0x2a1810,WOOD,.6f));c.box({0,3270,860},{4940,44,170},10,brass);
        const float mm=1.72f;art.flat(g,art.plaque,Frame{{0,3420,955}},mm,14);for(int sx:{-1,1})for(int sy:{0,1})g.oval({sx*(700*mm-46),3466+sy*(250*mm-92),966},{15,15,8},Paint(0x6b4313,BRASS,.3f),14,8);
    }
    // One streak of the thing that got out: along the floor from the hatch, through the door.
    V route(float u)const{const V a{HATCH.x,HATCH.y-HATCH_H*.45f,-220},b{HATCH.x+90,30,60},c_{1350,30,420},d{2060,30,-500},e{DOOR.x-120,500,BACK+40};float x=sat(u)*4;int k=std::min(3,int(x));float f=x-k;const V q[5]={a,b,c_,d,e};V p0=q[std::max(0,k-1)],p1=q[k],p2=q[k+1],p3=q[std::min(4,k+2)];return .5f*((2*p1)+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f*f*f);}
    void streak(Mesh& g,float t)const{
        const float head=ss(MERELY+.05f,ESCAPED+.34f,t),fade=1-ss(ESCAPED+.5f,ESCAPED+1.5f,t);constexpr int N=70;Dice d{404};d();V q[N+1];
        for(int i=0;i<=N;i++){float u=i/float(N);q[i]=route(u)+V{70*(d()-.5f),float(i%2)*34*d(),70*(d()-.5f)};}
        for(int i=0;i<N;i++){float u=(i+1)/float(N),lead=head-u;float on=lead<0?0:(.35f+1.3f*expf(-lead*9))*fade*(.7f+.3f*sinf(i*2.4f+t*50));g.rod(q[i],q[i+1],on>.02f?5.f+8.f*sat(on):.02f,Paint(V{.75f,1.45f,2.7f}*(.2f+1.6f*on),LAMP,.3f),6);}
    }
    // Behind her back it feels its way out of the little door, over the sill and along the boards.
    float slips(float t)const{return ss(GONE-.30f,GONE-.12f,t)*(1-ss(THERE-.62f,THERE-.40f,t));}
    void slip(Mesh& g,float t)const{
        const float on=slips(t),out=ss(GONE-.05f,GONE+.75f,t);const V in{HATCH.x-20,HATCH.y+40,-420},sill{HATCH.x-10,HATCH.y-HATCH_H*.5f+12,-244},down{HATCH.x+30,14,-170},on_{HATCH.x+470,14,60};
        auto part=[&](int k,V a,V b,float from,float to){const float u=ss(from,to,out),lit=on*sat(u*4)*(.62f+.38f*sinf(t*41+k*1.9f));bolt(g,a,mix(a,b,std::max(u,.02f)),80+k*5+int(floorf(t*12))%4,lit,2.3f,.12f);};
        part(0,in,sill,0,.25f);part(1,in+V{70,60,-30},sill+V{50,0,0},0,.3f);part(2,sill,down,.25f,.5f);part(3,down,on_,.5f,1.f);
    }
    // Two companies, flown in, and what flies into them.
    void companies(Mesh& g,float t,bool tall)const{
        const float side=tall?560:930,mm=tall?1.50f:1.46f;
        for(int k:{0,1}){const float at=k?COMPANIES+.02f:TWO-.02f,x=k?side:-side;const float in=enter(t,HACKED-.12f+.10f*k,.26f,.35f);const bool hit=t>at;const float jolt=hit?expf(-(t-at)*7)*sinf((t-at)*46):0;
            Frame f=Frame{{x,(1-in)*3000,tall?430.f:60.f}}.turn(Y,k?-.10f:.10f).turn(Z,.045f*jolt);
            // both drawings are there all along; the one that isn't true yet stands behind the other
            art.flat(g,art.towerHit[k],f*Frame{{0,0,hit?14.f:-14.f}},mm,10);art.flat(g,art.tower[k],f*Frame{{0,0,hit?-14.f:14.f}},mm,10);
            for(int s:{-1,1})g.rod(f.at({s*300.f*mm*.6f,900*mm,-24}),f.at({s*300.f*mm*.6f,900*mm,-24})+Y*3600,5,Paint(0x1a1412),6);
            const float zap=t>at-.05f?expf(-std::max(0.f,t-at)*3.2f):0;for(int j=0;j<3;j++)bolt(g,V{x+(j-1)*230.f+(k?260.f:-260.f),2900,tall?600.f:300.f},f.at({(j-1)*110.f*mm*.5f,(1000-j*66)*mm,30}),uint32_t(60+k*7+j),t>at-.05f?zap*(.6f+.4f*sinf(t*60+j*2)):0,4.6f,.09f);
        }
    }
    // The group chat: paper bubbles, let down from the flies one after another until there's no more room.
    // None hangs in front of the sign (its strings would cross the words) or low enough for the lyric card to cover it.
    void chatter(Mesh& g,float t,bool tall)const{
        struct Note {float x,y,z;int kind;float size;};
        static const Note WIDE[]={{-1650,1950,-300,0,1.35f},{1500,2080,-420,1,1.3f},{-820,2350,-700,2,1.15f},{760,2420,-760,3,1.15f},{-2050,1180,-650,3,1.1f},{2240,1760,-700,0,1.0f},{-1290,1380,120,1,1.05f},{1130,1560,60,2,1.1f},{-330,2620,-900,0,.95f},{330,2700,-900,1,.9f},{-1980,2560,-880,2,1.0f},{1960,2600,-900,3,1.0f},{-1230,2840,-1000,3,.85f},{1240,2880,-1000,0,.85f},{-2230,2160,-560,2,.9f},{-2140,1590,-660,1,.82f}};
        static const Note TALL[]={{-760,2150,-300,0,1.2f},{720,2300,-420,1,1.2f},{-420,2700,-700,2,1.1f},{430,2850,-760,3,1.1f},{-830,1890,-120,3,.90f},{800,1640,20,0,.95f},{-720,3150,-820,1,1.0f},{700,3280,-860,2,1.0f},{0,3420,-900,0,1.0f},{-520,3700,-940,3,.95f},{540,3800,-960,1,.95f},{0,3980,-1000,2,.9f},{-1080,2560,-640,2,.8f},{1090,2660,-660,0,.8f},{-860,3980,-1000,0,.85f},{880,4080,-1000,3,.85f}};
        const Note* q=tall?TALL:WIDE;
        for(int i=0;i<16;i++){const float at=mix(STARTED-.10f,CHAT+.10f,powf(i/15.f,.75f));const float in=enter(t,at,.24f,.32f);const Note& n=q[i];
            Frame f=Frame{{n.x,n.y+(1-in)*(4600-n.y)-150*n.size,n.z}}.turn(Z,.05f*sinf(t*1.7f+i*2.3f)*in).turn(Y,-.00011f*n.x);
            art.flat(g,art.bubble[n.kind],f,n.size*1.18f,12);for(int s:{-1,1})g.rod(f.at({s*150.f*n.size,285*n.size*1.18f,-10}),f.at({s*150.f*n.size,285*n.size*1.18f,-10})+Y*4200,3.4f,Paint(0x1a1412),5);}
        const float in=enter(t,GROUP-.05f,.26f,.30f),mm=tall?1.42f:1.75f;Frame f{{0,(tall?1770.f:1690.f)+(1-in)*3200,330}};art.flat(g,art.secret,f,mm,22);for(int s:{-1,1})g.rod(f.at({s*480.f*mm,320*mm,-14}),f.at({s*480.f*mm,320*mm,-14})+Y*4000,6,Paint(0x1a1412),6);
    }
    // A brass-rimmed magnifying glass, held by its handle.
    void loupe(Mesh& g,Frame at)const{
        Scope s(g,at);const float r=92;g.rod({0,-70,0},{0,58,0},13,Paint(0x2b1a14,ENAMEL,.3f),18);g.rod({0,52,0},{0,82,0},9,brass,14);
        g.tube(64,12,[&](float u){float a=u*tau;return Q{r*sinf(a),172+r*cosf(a),0,9};},brass);for(int f:{-1,1})g.patch(48,8,[&](float u,float v){float a=u*tau,q=v*r;return Vertex(V{q*sinf(a),172+q*cosf(a),f*10*(1-v*v)},Paint(0xffffff,GLASS,.04f),Q{});},true,float(f));
    }
    void fan(Mesh& g,Frame at,float open)const{
        Scope s(g,at);const int n=13;for(int i=0;i<n;i++){float a=mix(-1.f,1.f,i/float(n-1))*open;V d{sinf(a),cosf(a),0};g.rod(d*10,d*150,3.2f,Paint(0x3a2115,WOOD,.4f),6);}
        g.patch(n*4,4,[&](float u,float v){float a=mix(-1.f,1.f,u)*open,r=mix(86.f,236.f,v);return Vertex(V{r*sinf(a),r*cosf(a),7*(2*fabsf(fmodf(u*(n-1),1.f)-.5f)-.5f)},Paint(v>.86f?0xe0a93a:0x1f7a74,CLOTH,.8f),Q{u*500,v*150,0,0});});
    }
};
} // namespace jf::numbers
