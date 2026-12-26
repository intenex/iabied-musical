#pragma once
// No. 18 "Shut It Down": the people near the lens, filmed for the film's own shots (docs/numbers.md, "Cutouts").
// The stadium, the crowd and the lettering are the film's (src/cinema/songs/shut/). What everybody wears is in company.hpp.
#include "cutout.hpp"

namespace jf::numbers {
// ---------------------------------------------------------------- the cards of the stunt
constexpr float CARDW=352,CARDH=299; // .40 x .34 m, as the crowd's
// Red to the field, white to its holder; the frame's z looks out of the red face.
inline void stuntCard(Mesh& g,Frame at,uint32_t front=0xc9221b){
    Scope s(g,at);
    const Paint red(rgb(front),MATTE,.62f),white(rgb(0xe9e3d6),MATTE,.8f);
    auto p=[](float u,float v,float z){float x=(u-.5f)*CARDW,y=(v-.5f)*CARDH;return V{x,y,z-7*sq(2*u-1)+2.5f*sinf(v*3+u*2)};};
    for(int f:{1,-1})g.patch(14,12,[&](float u,float v){return Vertex(p(u,v,f*1.6f),f>0?red:white,Q{u*CARDW,v*CARDH,0,0});},false,float(f));
    for(int e=0;e<4;e++)g.tube(12,6,[&](float t){V q=e<2?p(t,float(e),0):p(float(e-2),t,0);return four(q,2.1f);},red.tint(.92f));
}
// The wrist that holds a card by its edge: palm and fingers over the red side, the thumb behind it. e: a point on the edge and the
// way the fingers go, on the card (mm).
inline Frame edgeGrip(const Frame& card,V e,V reach,float deep=74){
    const V z=unit(card.dir(reach)),back=unit(card.dir(V{0,-.06f,1}));
    Frame w=Frame::look({},z,back);w.o=card.at(e)-w.z*deep+w.y*15.f;return w;
}
const Fingers EDGE=fingers(.20f,.24f,.29f,.36f,-.02f,V{.40f,-.70f,.58f},.20f);
const Fingers HELDUP=fingers(.26f,.40f,.52f,.66f,.05f,V{.40f,-.70f,.58f},.30f); // one hand, up high: the fingers fall over the edge one after another
const Fingers BEHIND=fingers(.03f,.04f,.06f,.09f,-.02f,V{.24f,-.30f,.92f},.10f); // seen from behind: fingers flat on the far side, the thumb along the near one

// ---------------------------------------------------------------- "And that means you" (chorus two's lead-in, pre2.ts, Q7)
// A wall of blue cards with a hole in it. A dad, a mum and an old neighbour sit down in the empty seats beside the daughter, who is there
// first; they look at us, and on "you" up go their cards, and the wall is whole.
struct GapFilled:Cutout {
    static constexpr uint32_t SEA=0x1b468c;
    struct Fan {Role role;Outfit wears;float along,late;}; // m along the row; s after the first to sit down (below zero: sitting already)
    Score S{"shut-it-down"};
    const float AND=S.at("and",99.9f),MEANS=S.at("means",100),YOU=S.at("you",101),SITS=AND-.34f;
    enum {END_L,OLD,FATHER,CHILD,MOTHER,END_R};
    const vector<Fan> fans{
        {JUNE,PARAMEDIC,-2.071f,-9},
        {OKAFOR,NEIGHBOUR,-1.603f,.20f},
        {FELIX,DAD,-1.134f,.0f},
        {ADA,KID,-.666f,-9},
        {JUNE,MOM,-.197f,.12f},
        {OKAFOR,fan(),.271f,-9}};
    static Outfit fan(){Outfit o=NEIGHBOUR;o.cloth=rgb(0x8a6a2c);o.trousers=rgb(0x3a3f4a);o.feather=rgb(0x35563f);o.second=rgb(0xe9dcc0);return o;} // somebody else's coat and hat
    const vector<float> grips{0,64,-78,-52,-52,0}; // where on the card's side each one holds it (mm), so neighbours' hands keep clear of each other
    const vector<float> seeds{1.7f,4.6f,5.65f,4.44f,3.37f,5.46f};
    vector<Part> parts;
    V place(int k)const{return at(V{87.28f,17.58f,fans[k].along});}
    static float low(Role r){return (r==JUNE?798:r==FELIX?843:r==OKAFOR?810:521)-452.f;} // how far the hips come down to the seat
    static float top(Role r){return r==JUNE?1650:r==FELIX?1660:r==OKAFOR?1630:1130;}
    static float shoulders(Role r){return r==JUNE?1137:r==FELIX?1194:r==OKAFOR?1152:750;}
    float down(int k,float t)const{const float u=(t-SITS-fans[k].late-.10f)/.62f;return u<=0?0:u>=1?1:settle(u,.03f);}
    float lift(int k,float t)const{const float at[]{0,.10f,.03f,.0f,.05f,0},u=(t-YOU+.14f-at[k])/.50f;return u<=0?0:u>=1?1:settle(u,.05f);}
    bool end(int k)const{return k==END_L||k==END_R;}
    // On the lap at first, tilted to us, its lower edge on the thighs; at the chest while its owner is still on their way down.
    Frame card(int k,float t)const{
        const Role r=fans[k].role;const float n=down(k,t),drop=low(r)*n,sway=sinf(t*1.4f+k*2.1f),d=lift(k,t);const bool small=k==CHILD;
        if(end(k))return Frame{place(k)+V{4*sway,shoulders(r)-drop+148,-60}}.turn(Z,.02f*sway).turn(X,-.06f);
        const V chest{3*sway,shoulders(r)-236,212},lap{3*sway,small?618.f:664.f,small?-34.f:-16.f},up{6*sway,top(r)-drop+(small?52.f:128.f),small?-128.f:-170.f}; // the child's arms are short
        return Frame{place(k)+mix(mix(chest,lap,n),up,d)+Z*(70*sinf(pi*sat(d)))}.turn(Z,.03f*sway).turn(X,mix(mix(-.10f,-.74f,n),-.06f,d));
    }
    // By its sides on the lap, by its lower edge in the air, so nobody's elbows are in their neighbour's ribs.
    Frame hand(int k,int h,float t)const{
        const float s=h?-1.f:1.f,u=end(k)?1:sat(lift(k,t));
        return edgeGrip(card(k,t),V{s*mix(CARDW*.5f,104.f,u),mix(grips[k],-CARDH*.5f,u),0},mix(V{-s*.88f,.47f,.05f},V{-s*.12f,.99f,.05f},u),k==CHILD?50.f:74.f);
    }
    GapFilled():Cutout("shut-gap",V{87.28f,17.58f,-.90f},-pi*.5f){
        from=AND-.04f;to=YOU+.5f;
        const V lens=at(V{84.0f,18.84f,-.90f});
        for(int k=0;k<int(fans.size());k++){
            const Fan& f=fans[k];parts.emplace_back(f.role,S,-1,seeds[k]);Part& p=parts.back();
            p.marks.clear();p.marks.push_back({0,place(k),0});p.groove={P{0,.06f}};
            const Arm carry{{.30f,-.10f,.60f},{-.5f,.8f,.2f},{0,.1f,1},{.40f,-.90f,-.10f},EDGE};
            p.at(90).arms(carry).face(HOPE).look(lens).over(.05f);
            const float a=SITS+f.late;
            if(f.late<-1)p.at(90).hips(V{0,-low(f.role),-268}).spine(.03f).over(.05f);
            else {
                p.at(a).spine(.36f).head(-.16f).over(.24f);                       // bow first, the hips look for the seat
                p.at(a+.08f).hips(V{0,-low(f.role)*.52f,-150}).over(.24f);
                p.at(a+.26f).hips(V{0,-low(f.role),-268}).over(.40f,.03f);
                p.at(a+.38f).spine(.02f).head(0).over(.42f);
            }
            if(f.role==ADA)p.at(90).kick(0,V{6,-226,206}).kick(1,V{4,-214,224}).over(.05f); // her feet don't reach the ground
            for(int h:{0,1})p.holds.push_back({h,0,1e5f,[=,this](float t){return hand(k,h,t);},EDGE,.02f});
        }
        Part &old=parts[OLD],&dad=parts[FATHER],&kid=parts[CHILD],&mom=parts[MOTHER];
        const auto head=[&](int k){return place(k)+V{0,(fans[k].role==ADA?900.f:1350.f)-low(fans[k].role),-200};};
        const Mood WARM{.80f,.74f,0,0,0,.08f,.05f,.20f,0,0,.36f,0,0};
        dad.at(91).face(CALM).look(head(CHILD)).over(.05f);dad.at(MEANS-.02f).face(DELIGHT).over(.35f);dad.at(YOU-.20f).look(lens).head(-.02f,0,-.03f).over(.36f);
        kid.at(91).face(BEAM).look(head(FATHER)).head(-.03f,.12f,.03f).over(.05f);kid.at(YOU-.30f).look(lens).head(-.05f,0,.03f).over(.34f);
        mom.at(91).face(HOPE).look(head(CHILD)).over(.05f);mom.at(MEANS+.06f).face(DELIGHT).look(lens).head(-.02f,0,.04f).over(.40f);mom.at(YOU-.06f).face(BEAM).over(.35f);
        old.at(91).face(Mood{.42f,.40f,0,0,0,.02f,.05f,.10f,0,0,.16f,0,0}).look(head(FATHER)).over(.05f);old.at(MEANS+.22f).face(WARM).look(lens).head(0,0,-.03f).over(.42f);
    }
    int cast()const override{return int(fans.size());}
    void build(Mesh& g,int k,float t)override{dressed(g,parts[k],fans[k].wears,t,{},[&](Mesh& m,const Pose&){stuntCard(m,card(k,t),SEA);});}
    // The floods of the far stand from behind the lens, cool and high; those of their own stand on hats and shoulders.
    Light light(float,const Lens& l)override{
        Rig r;const V mid{l.eye.x,1000,-150};
        r.flood(unit(V{-.42f,.62f,.80f}),V{1.42f,1.40f,1.36f},mid,2400);
        r.light.skyRGB=V{.16f,.18f,.27f};
        r.light.rim=unit(V{.45f,.62f,-.70f});r.light.rimRGB=V{1.0f,1.04f,1.2f}*.95f;
        return r.light;
    }
};

// ---------------------------------------------------------------- M: "that's what we're marching for"
// From behind the front rows, across the field to WE'D RATHER LIVE: they get to their feet with their cards, one after another.
struct FrontRows:Cutout {
    struct Fan {Role role;Outfit wears;float along,ahead,tread;float late;}; // m along the stand, m in front of row 4, m below it; s after the first
    Score S{"shut-it-down"};
    const float FOR=S.at("for",139),UP=FOR-.14f;
    enum {SITE,MOTHER,FATHER,CHILD,OLD,MEDIC};
    const vector<Fan> fans{
        {FELIX,BUILDER,4.02f,0,0,.16f},
        {JUNE,MOM,4.75f,0,0,.02f},
        {FELIX,DAD,6.04f,0,0,.08f},
        {ADA,KID,6.68f,-.10f,-.43f,.20f},   // on her seat already
        {OKAFOR,NEIGHBOUR,4.38f,.80f,.35f,.22f},
        {JUNE,PARAMEDIC,5.66f,.80f,.35f,.12f}};
    vector<Part> parts;
    V place(int k)const{const Fan& f=fans[k];return at(V{-55.48f+f.ahead,2.90f-f.tread,f.along});}
    static float hip(Role r){return r==JUNE?798:r==FELIX?843:r==OKAFOR?810:521;}
    float risen(int k,float t,float dur=.64f)const{const float u=(t-UP-fans[k].late)/dur;return u<=0?0:u>=1?1:settle(u,.05f);}
    Frame card(int k,float t)const{
        const Role r=fans[k].role;const float d=risen(k,t,.72f),sway=sinf(t*1.6f+k*2.1f);
        if(k==CHILD)return Frame{place(k)+mix(V{0,905,176},V{8*sway,1172+22*fabsf(sinf(pi*S.beat(t)))*sat(d),84},d)}.turn(Z,.05f*sway*d).turn(X,mix(-.06f,-.12f,d));
        const float seat=hip(r)-452,up=(r==OKAFOR?1690.f:r==FELIX?1738.f:1708.f);
        return Frame{place(k)+mix(V{3*sway,up-seat-352,16},V{7*sway,up,112},d)}.turn(Z,.03f*sway+.02f*sinf(k*3.f)).turn(X,mix(-.05f,-.12f,d));
    }
    FrontRows():Cutout("shut-front",V{-55.48f,2.90f,5.377f},pi*.5f){
        from=FOR-.12f;to=S.at("if",140)-.02f;
        for(int k=0;k<int(fans.size());k++){
            const Fan& f=fans[k];parts.emplace_back(f.role,S,-1,1.9f+k*1.47f);Part& p=parts.back();
            p.marks.clear();p.marks.push_back({0,place(k),0});p.groove={P{0,.06f}};
            const float a=UP+f.late,low=hip(f.role)-452;
            const Arm carry{{.24f,.40f,.52f},{0,1,.1f},{0,.1f,1},{.80f,-.55f,-.10f},BEHIND};
            p.at(130).arms(carry).face(HOPE).look(at(V{60,13,k*1.5f-3})).over(.05f);
            if(k!=CHILD){
                p.at(130).hips(V{0,-low,-268}).spine(.10f).over(.05f);
                p.at(a-.10f).spine(.42f).head(-.20f).over(.26f);           // the weight comes forward over the feet
                p.at(a+.05f).hips(V{0,-low*.62f,-96}).over(.22f);
                p.at(a+.18f).hips(V{0,0,0}).spine(-.03f).head(-.04f).over(.44f,.03f);
            }
            for(int h:{0,1})p.holds.push_back({h,0,1e5f,[=,this](float t){
                const float s=h?-1.f:1.f;return edgeGrip(card(k,t),V{s*(k==CHILD?88.f:122.f),-CARDH*.5f,0},V{-s*.10f,.99f,.03f},54);},BEHIND,.02f});
        }
    }
    int cast()const override{return int(fans.size());}
    void build(Mesh& g,int k,float t)override{dressed(g,parts[k],fans[k].wears,t,{},[&](Mesh& m,const Pose&){stuntCard(m,card(k,t));});}
    // The floods of their own stand from above and behind; the far ones edge them.
    Light light(float,const Lens&)override{
        Rig r;const V mid{0,1100,200};
        r.flood(unit(V{.42f,.74f,-.52f}),V{1.30f,1.30f,1.30f},mid,3000);
        r.light.skyRGB=V{.15f,.16f,.23f};
        r.light.rim=unit(V{-.45f,.55f,.72f});r.light.rimRGB=V{1.0f,1.04f,1.2f}*.8f;
        return r.light;
    }
};

// ---------------------------------------------------------------- R: "Moms and dads and cops and soldiers"
// One row of the east stand from the front: a wall of red cards. On each word a card comes down, and there is somebody behind it.
struct StadiumRow:Cutout {
    static constexpr float LINE=82.48f; // where the row's feet are, in the stadium (m); the places below run along the row
    struct Seat {float along,back,up;}; // m along the row, mm behind its line, mm of seat stood on
    struct Holder {Role role;Outfit wears;Seat seat;float down;float rest;}; // the moment their card starts down; how high it rests, from the shoulders (mm)
    Score S{"shut-it-down"};
    const float MOMS=S.at("moms",148)+.08f,DADS=S.at("dads",148)-.10f,COPS=S.at("cops",148)-.14f,SOLDIERS=S.at("soldiers",148)-.12f,NEVER=1e6f;
    const vector<Holder> row{
        {OKAFOR,NEIGHBOUR,{17.50f,0,0},NEVER,0},
        {JUNE,MOM,{18.18f,20,0},MOMS,-228},
        {ADA,KID,{18.755f,14,375},DADS+.22f,0},
        {FELIX,DAD,{19.18f,0,0},DADS,-146},
        {OKAFOR,OFFICER,{19.86f,25,0},COPS,-262},
        {JUNE,SOLDIER,{20.50f,-10,0},SOLDIERS,-250},
        {FELIX,BUILDER,{21.18f,15,0},NEVER,0}};
    enum {EDGE_L,MOTHER,CHILD,FATHER,POLICE,ARMY,EDGE_R};
    const vector<float> seeds{1.7f,3.37f,4.44f,5.65f,7.18f,8.55f,9.92f}; // when each one blinks: never as their card comes down
    vector<Part> parts;
    V place(int k)const{const Seat& s=row[k].seat;return at(V{LINE,origin.y,s.along})+V{0,s.up,-s.back};}
    static float headAt(Role r){return r==OKAFOR?1340:r==ADA?900:1370;}
    static float shoulders(Role r){return r==JUNE?1137:r==FELIX?1194:r==OKAFOR?1152:750;}
    static float down(float t,float from,float dur=.62f){const float u=(t-from)/dur;return u<=0?0:u>=1?1:settle(u,.05f);}
    // Where holder k's card is: up before the face, then down to the chest. The daughter's goes the other way, over her head.
    Frame card(int k,float t)const{
        const Holder& h=row[k];const V o=place(k);const float d=down(t,h.down),sway=sinf(t*1.3f+k*2.1f),drift=sinf(t*.83f+k*1.3f);
        const float face=headAt(h.role),small=h.role==ADA?.78f:1;
        V up{4*sway,face-(h.role==ADA?18.f:k==POLICE?52.f:34.f)+3*drift,k==POLICE?318.f:250.f*small}; // his cap has a peak
        if(k==CHILD){
            const float hop=d*7*fabsf(sinf(pi*S.beat(t)));
            return Frame{o+mix(up,V{-22+12*sinf(pi*S.beat(t))*d,face+258+hop,142},d)}.turn(Z,(.05f*sinf(pi*S.beat(t)))*d).turn(X,mix(-.03f,-.16f,d));
        }
        if(k==FATHER){ // one hand: the other arm is round her
            V chest{122,shoulders(h.role)+h.rest+3*drift,226};
            return Frame{o+mix(up+V{14,0,0},chest,d)+Z*(46*sinf(pi*sat(d)))}.turn(Z,mix(.02f,-.10f,d)+.012f*sway).turn(X,mix(-.04f,.16f,d));
        }
        V chest{6*sway,shoulders(h.role)+h.rest+3*drift,212};
        return Frame{o+mix(up,chest,d)+Z*(52*sinf(pi*sat(d)))}.turn(Z,.014f*sway+.02f*sinf(k*3.f)).turn(X,mix(-.05f,.20f,d)-.10f*sinf(pi*sat(d)));
    }
    StadiumRow():Cutout("shut-row",V{LINE,15.06f,18.20f},-pi*.5f){
        from=S.at("moms",148)-.62f;to=S.at("would",151);
        for(int k=0;k<int(row.size());k++){
            parts.emplace_back(row[k].role,S,-1,seeds[k]);Part& p=parts.back();
            p.marks.clear();p.marks.push_back({0,place(k),0});p.groove={P{0,.10f}};
            const Arm carry{{.30f,.10f,.60f},{-.5f,.8f,.2f},{0,.1f,1},{.62f,-.78f,-.10f},EDGE};
            p.at(140).arms(carry).face(HOPE).look(at(V{76,15.9f,19.4f})).head(.04f).over(.05f);
            for(int hand=0;hand<2;hand++){
                if(k==FATHER&&hand==1)continue;
                const float s=hand?-1.f:1.f;
                p.holds.push_back({hand,0,1e5f,[=,this](float t){
                    const Frame c=card(k,t);
                    if(k==FATHER)return edgeGrip(c,V{58,-CARDH*.5f,0},V{-.22f,.97f,.08f});
                    if(k==CHILD){const float d=down(t,row[k].down);return edgeGrip(c,mix(V{s*CARDW*.5f,-52,0},V{s*112.f,-CARDH*.5f,0},d),mix(V{-s*.88f,.47f,.05f},V{-s*.16f,.98f,.05f},d),mix(66.f,50.f,d));} // over her head, by its lower edge
                    return edgeGrip(c,V{s*CARDW*.5f,-64,0},V{-s*.88f,.47f,.05f});},EDGE,.02f});
            }
        }
        const auto lens_=[&](float along){return at(V{79.3f,16.55f,along});};
        Part &mom=parts[MOTHER],&kid=parts[CHILD],&dad=parts[FATHER],&cop=parts[POLICE],&army=parts[ARMY];
        mom.at(MOMS+.20f).face(DELIGHT).look(lens_(18.5f)).head(-.02f,.0f,.05f).over(.45f);
        mom.at(DADS+.75f).look(at(V{82.4f,16.45f,18.85f})).face(BEAM).head(-.02f,0,.04f).over(.5f);
        dad.at(DADS+.18f).face(DELIGHT).look(lens_(19.2f)).head(-.02f,0,-.04f).spine(-.02f,.02f,0).over(.45f);
        dad.at(DADS+.95f).look(at(V{82.10f,16.50f,18.74f})).face(BEAM).head(-.03f,.10f,-.05f).spine(-.01f,.03f,0).over(.5f);
        // his arm is behind her back and his hand on her side
        const V her=place(CHILD);
        dad.holds.push_back({1,0,1e5f,[=,this](float t){
            const float b=2*sinf(t*1.1f);Frame w=Frame::look({},unit(V{.30f,.02f,.95f}),unit(V{-.96f,.22f,.28f}));w.o=her+V{-139,617+b,-40};return w;},fingers(.30f,.34f,.38f,.42f,.04f,V{.4f,-.4f,.8f}),.02f});
        dad.at(141).right(Arm{{.60f,-.45f,-.10f},{.2f,0,1},{1,.2f,.2f},{.55f,-.30f,-.95f},RELAX}).over(.05f);
        kid.at(DADS+.24f).face(BEAM).look(lens_(18.9f)).head(-.05f,0,.03f).over(.35f);
        const Mood WARM{.80f,.74f,0,0,0,.08f,.05f,.20f,0,0,.36f,0,0};
        cop.at(COPS+.20f).face(WARM).look(lens_(19.6f)).head(.03f,0,.03f).over(.45f);
        cop.at(COPS+.62f).head(-.03f,0,.02f).over(.4f);
        army.at(SOLDIERS+.18f).face(DELIGHT).look(lens_(20.2f)).head(-.02f,0,-.05f).over(.42f);
    }
    int cast()const override{return int(row.size());}
    void build(Mesh& g,int k,float t)override{dressed(g,parts[k],row[k].wears,t,{},[&](Mesh& m,const Pose&){stuntCard(m,card(k,t));});}
    // The floods of the far stand from behind the lens, cool and high; those of their own stand on hats and shoulders; the red of
    // twenty thousand cards from below.
    Light light(float,const Lens& l)override{
        Rig r;const V mid{l.eye.x,1250,0};
        r.flood(unit(V{-.42f,.62f,.80f}),V{1.42f,1.40f,1.36f}*1.05f,mid,2400);
        r.light.skyRGB=V{.17f,.18f,.25f};
        r.light.rim=unit(V{.45f,.62f,-.70f});r.light.rimRGB=V{1.0f,1.04f,1.2f}*.95f;
        r.spot(V{l.eye.x,-500,1700},mid,70,40,V{1.5f,.24f,.16f}*.42f,2600,0,.5f,.2f);
        return r.light;
    }
};

// ---------------------------------------------------------------- L: "And knew that everyone else did too"
// In the dark, one person standing with her card up, who can see nobody else's. On "knew" the stranger on one side puts his phone's torch on:
// he has a card too. On "that", the one on her other side. On "everyone" the rows behind light up, and she lifts hers high.
struct Alone:Cutout {
    Score S{"shut-it-down"};
    const float KNEW=S.at("knew",143),THAT=S.at("that",144),ALL=S.at("everyone",144),ELSE=S.at("else",145);
    enum {HER,OLD,SITE};
    Part her{JUNE,S,-1,2.35f},old{OKAFOR,S,-1,4.6f},site{FELIX,S,-1,5.46f};
    Part& part(int k){return k==HER?her:k==OLD?old:site;}
    static V place(int k){return k==HER?V{0,0,0}:k==OLD?V{572,0,-34}:V{-590,0,-20};}
    float torch(int k,float t)const{const float on=k==OLD?KNEW:THAT;return smooth(sat((t-on+.02f)/.09f));}
    float lift(float t)const{const float u=(t-ALL-.16f)/.62f;return u<=0?0:u>=1?1:settle(u,.04f);}
    Frame card(int k,float t)const{
        const V o=place(k);const float sway=sinf(t*1.2f+k*2.1f);
        if(k==HER){
            const float d=lift(t);const V chest{3*sway,905,226},high{4*sway,1735+3*sinf(t*2.3f),104};
            return Frame{o+mix(chest,high,d)+Z*(96*sinf(pi*sat(d)))}.turn(Z,.012f*sway).turn(X,mix(.10f,-.12f,d));
        }
        const float s=k==OLD?1.f:-1.f;const float up=smooth(sat((t-ALL-.30f)/.5f)); // held out from the chest on the outer side; a little higher with everybody's
        return Frame{o+V{s*(66+3*sway),(k==OLD?985.f:1010.f)+46*up,252}}.turn(Z,-s*.07f+.01f*sway).turn(X,.06f);
    }
    // The hand with the phone, in front of his own chest on the side nearer to her: palm and torch towards himself.
    Frame hand(int k,float t)const{
        const float s=k==OLD?1.f:-1.f,b=3*sinf(t*1.5f+k);
        const V z=unit(V{s*.20f,.96f,-.10f}),back=unit(V{-s*.42f,.02f,.90f});
        Frame w=Frame::look({},z,back);w.o=place(k)+V{-s*176,(k==OLD?968.f:998.f)+b,372};return w;
    }
    Frame phone(int k,float t)const{Frame w=hand(k,t);w.o=w.at({0,-39,104});return w;}
    void phoneArt(Mesh& g,int k,float t)const{
        const Frame f=phone(k,t);Scope _(g,f);Craft c(g);
        c.box({0,0,0},{70,8,146},3,Paint(rgb(0x15161b),STEEL,.35f));
        const float on=torch(k,t);
        c.cylinder({k==OLD?-20.f:20.f,-6,56},6.5f,2.4f,Paint(mix(V{.2f,.2f,.2f},V{1,.96f,.86f},on),on>.02f?LAMP:MATTE,.4f),18);
    }
    Alone():Cutout("shut-alone",V{-83.412f,15.90f,-60.577f},1.4447f){
        from=S.at("quarter",142)+1.2f;to=ELSE+.12f;
        for(int k:{HER,OLD,SITE}){Part& p=part(k);p.marks.clear();p.marks.push_back({0,place(k),k==HER?0.f:k==OLD?-.20f:.20f});p.groove={P{0,.02f}};}
        const V lens{0,1330,2600};
        const Arm carry{{.24f,-.12f,.62f},{-.5f,.8f,.2f},{0,.1f,1},{.62f,-.78f,-.10f},EDGE};
        for(int h:{0,1})her.holds.push_back({h,0,1e5f,[=,this](float t){
            const float s=h?-1.f:1.f;return edgeGrip(card(HER,t),V{s*CARDW*.5f,-104,0},V{-s*.88f,.47f,.05f});},EDGE,.02f});
        for(int k:{OLD,SITE}){
            const int out=k==OLD?0:1;const float s=k==OLD?1.f:-1.f;
            part(k).holds.push_back({out,0,1e5f,[=,this](float t){return edgeGrip(card(k,t),V{s*CARDW*.5f,-88,0},V{-s*.88f,.47f,.05f});},EDGE,.02f});
            part(k).holds.push_back({1-out,0,1e5f,[=,this](float t){return hand(k,t);},fingers(.50f,.60f,.70f,.80f,-.02f,V{.62f,-.62f,.48f},.16f),.02f});
            part(k).at(140).arms(carry).face(Mood{0,0,.10f,.05f,0,0,.30f,0,.12f,0,.04f,.04f,.05f}).look(V{s*500,1130,2400}).head(.05f).over(.05f);
        }
        // Nobody to be seen: her eyes go out over the dark, then down.
        const Mood ALONE_{.05f,0,.22f,.10f,0,.02f,.62f,-.10f,.30f,0,.04f,.12f,.10f},FOUND{.34f,.28f,0,0,0,.20f,.26f,.40f,0,.22f,.02f,.38f,0};
        her.at(140).arms(carry).face(ALONE_).look(V{420,1240,2400}).head(.06f,0,.02f).shoulders(.10f,.10f).over(.05f);
        her.at(from+.08f).look(V{-700,1120,2100}).head(.09f,0,-.02f).over(.34f);
        // His light. She turns, and there is a card.
        her.at(KNEW+.07f).look(V{560,1330,330},1).head(-.02f,.10f,.03f).face(FOUND).spine(.0f,.02f,.07f).over(.30f);
        her.at(THAT+.26f).face(Mood{.62f,.56f,0,0,0,.10f,.24f,.24f,0,0,.20f,.10f,0}).shoulders(0,0).over(.34f);
        // Then she looks up and out: everybody.
        her.at(ALL+.02f).look(lens+V{0,160,0}).head(-.08f,0,.03f).face(BEAM).spine(-.03f,0,0).over(.34f);
        const V eyes{0,1372,70};
        old.at(KNEW-.05f).look(eyes).head(.02f,.0f,.05f).face(Mood{.72f,.70f,0,0,0,.05f,.10f,.22f,0,0,.34f,0,0}).over(.30f);
        old.at(THAT+.12f).head(.10f,0,.05f).over(.22f);old.at(THAT+.36f).head(-.01f,0,.05f).over(.30f); // a nod
        old.at(ALL+.42f).look(lens+V{200,100,0}).face(DELIGHT).over(.36f);
        site.at(THAT-.05f).look(eyes).head(.0f,.0f,-.05f).face(DELIGHT).over(.30f);
        site.at(ALL+.10f).face(BEAM).head(.07f,0,-.05f).over(.20f);site.at(ALL+.32f).head(-.02f,0,-.04f).over(.28f);
        site.at(ALL+.50f).look(lens+V{-200,100,0}).over(.36f);
    }
    int cast()const override{return 3;}
    void build(Mesh& g,int k,float t)override{
        dressed(g,part(k),k==HER?PARAMEDIC:k==OLD?NEIGHBOUR:BUILDER,t,{},[&](Mesh& m,const Pose&){stuntCard(m,card(k,t));if(k!=HER)phoneArt(m,k,t);});}
    // The moon finds her alone; then two phones, each on its owner's card and face, with enough over for her; then everybody's.
    Light light(float t,const Lens&)override{
        Rig r;const V mid{0,1200,0};const float all=smooth(sat((t-ALL)/.6f));
        r.flood(unit(V{-.55f,.55f,.62f}),V{.014f,.021f,.042f},mid,2000);
        r.light.skyRGB=V{.018f,.024f,.048f}+V{.12f,.10f,.075f}*all;
        r.light.rim=unit(V{.45f,.60f,-.72f});r.light.rimRGB=mix(V{.045f,.07f,.14f},V{1.4f,1.22f,.96f}*.52f,all);
        const V WHITE_{1.30f,1.18f,.98f};
        r.spot(V{-900,2900,2300},V{-30,1220,60},4.6f,3.6f,V{.52f,.72f,1.18f}*.95f,5200,0,.35f,.6f);
        for(int k:{OLD,SITE}){
            const float on=torch(k,t);const V led=phone(k,t).at({0,-20,60}),o=place(k);const float s=k==OLD?1.f:-1.f;
            r.spot(led+V{-s*30,20,70},o+V{s*30,1215,60},52,30,WHITE_*((k==OLD?1.18f:.92f)*on),1700,0,.55f,.4f);
            r.spot(V{s*330,1190,430},V{0,1300,40},38,34,WHITE_*(.66f*on),1300,0,.55f,.4f);
        }
        r.spot(V{0,900,1500},mid,60,36,WHITE_*(.42f*all),3200,0,.6f,.2f);
        return r.light;
    }
};

// ---------------------------------------------------------------- K: "... right beside you"
// The march comes on; the lens walks backwards ahead of it. Mom and the officer have an empty place between them, the dad behind it
// carries his daughter. On "you" mom holds out her hand to the lens, and the girl waves.
struct Marchers:Cutout {
    static constexpr float PACE=1.25f;  // m/s, the march's (MARCH.speed in d-march.ts)
    struct Walker {Role role;Outfit wears;float side,back;P step;}; // m to the lens's right of the empty place, m behind the front; seconds a step and its first
    Score S{"shut-it-down"};
    const float RIGHT=S.at("right",154),BESIDE=S.at("beside",154),YOU=S.at("you",156);
    enum {MOTHER,POLICE,FATHER,ARMY,SITE,NEAR_,MEDIC,CHILD};
    const vector<Walker> crowd{
        {JUNE,MOM,-.52f,0,{.442f,.10f}},
        {OKAFOR,OFFICER,.52f,.04f,{.458f,.33f}},
        {FELIX,DAD,.04f,1.30f,{.466f,.02f}},
        {JUNE,SOLDIER,-1.46f,.25f,{.436f,.30f}},
        {FELIX,BUILDER,1.46f,.30f,{.455f,.12f}},
        {OKAFOR,NEIGHBOUR,-1.74f,2.0f,{.462f,.20f}},
        {JUNE,PARAMEDIC,1.70f,1.95f,{.448f,.41f}},
        {ADA,KID,.04f,1.30f,{0,0}}};
    vector<Part> parts;
    // Where the dad's neck and his daughter's shins are, sixty times a second: she rides on the one, he holds the others.
    static constexpr float T0=153.4f,T1=158.4f;
    vector<V> necks;vector<std::array<V,4>> shins;
    V neck(float t)const{float f=std::clamp((t-T0)*60,0.f,float(necks.size()-1.001f));int i=int(f);return mix(necks[i],necks[i+1],f-i);}
    V shin(float t,int k)const{float f=std::clamp((t-T0)*60,0.f,float(shins.size()-1.001f));int i=int(f);return mix(shins[i][k],shins[i+1][k],f-i);}
    V walk(int k,float t)const{
        const Walker& w=crowd[k];
        return {w.side*880+22*sinf(t*.9f+k*2.3f),0,(PACE*(t-RIGHT)-w.back)*880+26*sinf(t*.7f+k*1.7f)};
    }
    // The cards, all of them up over the heads: by the foot in one hand, or in two.
    Frame card(int k,float t)const{
        const V o=k==CHILD?V{neck(t).x,ride(t).y,ride(t).z}:walk(k,t);const float sway=sinf(t*1.7f+k*2.1f),bob=6*sinf(tau*(t-crowd[k].step.y)/std::max(.4f,crowd[k].step.x)*.5f+.6f);
        switch(k){
            case MOTHER:return Frame{o+V{-196+7*sway,1748+bob,40}}.turn(Z,.10f+.035f*sway).turn(X,-.07f);
            case POLICE:return Frame{o+V{214+6*sway,1716+bob,40}}.turn(Z,-.09f+.03f*sway).turn(X,-.07f);
            case SITE:return Frame{o+V{205+6*sway,1766+bob,40}}.turn(Z,-.12f+.05f*sway).turn(X,-.10f);
            case CHILD:{const float d=down(t);return Frame{o+V{34*d+5*sway,1212+bob+4*d,130}}.turn(Z,-.16f*d+.05f*sway).turn(X,-.10f);}
            default:return Frame{o+V{6*sway,(k==ARMY?1716.f:1690.f)+bob*1.4f,130}}.turn(Z,.04f*sway).turn(X,-.12f);
        }
    }
    float down(float t)const{return smooth(sat((t-YOU+.30f)/.40f));} // the girl lets go of her card with one hand
    V ride(float t)const{return neck(t)+V{0,62-521,-84};} // sitting on his shoulders, just behind his neck
    Marchers():Cutout("shut-walk",V{41.014f,0,12.195f},pi){
        from=RIGHT;to=S.at("shut",157);
        const int sung=2; // the lead
        for(int k=0;k<int(crowd.size());k++){
            const Walker& w=crowd[k];
            parts.emplace_back(w.role,S,sung,2.3f+k*1.61f);Part& p=parts.back();
            p.cadence=w.step;p.marks.clear();p.marks.push_back({0,{},0});
            if(k!=CHILD)p.rides.push_back({0,1e5f,[=,this](float t){return walk(k,t);},0});
            p.at(140).arms(DOWN).face(HOPE).look(V{0,1500,1e5f}).hush(.62f).over(.05f);
        }
        // Straight into the lens from wherever they walk; x: a little to one side of it.
        const auto lens_=[&](int k,float x=0){const V o{crowd[k].side*880,1290,-crowd[k].back*880};const V d=V{x,1320,2640}-o;return o+d*(1e5f/d.z);};
        const auto grip=[&](int k,int hand,float along,float until=1e5f,bool alone=false){
            const float s=hand?-1.f:1.f;
            parts[k].holds.push_back({hand,0,until,[=,this](float t){return edgeGrip(card(k,t),V{s*along,-CARDH*.5f,0},V{-s*(alone?.24f:.10f),.97f,.06f},alone?84.f:74.f);},alone?HELDUP:EDGE,.02f,.30f});
        };
        grip(MOTHER,1,6,1e5f,true);grip(POLICE,0,6,1e5f,true);grip(SITE,0,6,1e5f,true);
        for(int k:{ARMY,NEAR_,MEDIC})for(int h:{0,1})grip(k,h,126);
        grip(CHILD,0,88);grip(CHILD,1,88,YOU-.30f);
        for(auto& t:necks)t={};
        for(int i=0;i<=int((T1-T0)*60)+1;i++)necks.push_back(parts[FATHER].pose(T0+i/60.f).bone[NECK].o);
        Part& kid=parts[CHILD];kid.afoot=0;
        kid.rides.push_back({0,1e5f,[this](float t){return ride(t);},0});
        kid.at(141).kick(0,V{62,-262,216}).kick(1,V{62,-262,216}).over(.05f);
        for(int i=0;i<=int((T1-T0)*60)+1;i++){const Pose p=kid.pose(T0+i/60.f);shins.push_back({p.bone[KNEE_L].o,p.bone[FOOT_L].o,p.bone[KNEE_R].o,p.bone[FOOT_R].o});}
        // his hands round her shins
        for(int h:{0,1})parts[FATHER].holds.push_back({h,0,1e5f,[=,this](float t){
            const V a=shin(t,2*h),b=shin(t,2*h+1),on=mix(a,b,.62f);const float s=h?-1.f:1.f;
            return fist(on+V{s*8,0,34},unit(a-b),unit(V{-s*.86f,.30f,.30f}),h);},fingers(.62f,.66f,.72f,.80f,.02f,V{.42f,-.62f,.5f}),.02f});

        Part &mom=parts[MOTHER],&cop=parts[POLICE],&dad=parts[FATHER],&army=parts[ARMY],&site=parts[SITE];
        mom.at(BESIDE-.2f).look(V{560,1300,2600}).face(DELIGHT).over(.6f);
        mom.at(YOU-.42f).look(lens_(MOTHER)).head(.02f,.0f,-.05f).over(.5f);
        mom.at(YOU-.22f).left(Arm{{.40f,-.26f,.70f},{.30f,.10f,.95f},{.10f,-.96f,.22f},{.40f,-.90f,-.20f},OPEN}).face(BEAM).spine(.03f,.03f,-.05f).over(.60f);
        cop.at(BESIDE+.1f).look(lens_(POLICE)).face(Mood{.62f,.60f,0,0,0,.06f,.05f,.20f,0,0,.30f,0,0}).over(.6f);
        cop.at(YOU-.05f).head(.07f,0,.04f).over(.35f);cop.at(YOU+.35f).head(-.02f,0,.03f).face(DELIGHT).over(.45f);
        dad.at(BESIDE).look(lens_(FATHER)).face(DELIGHT).over(.5f);
        kid.at(142).look(lens_(CHILD)).face(BEAM).over(.05f);
        // she lets go with one hand and waves
        const auto wave=[&](float s){return Arm{{.62f+.07f*s,.36f,.40f},{.10f+.42f*s,1,.16f},{-.08f*s,.14f,-1},{.75f,-.65f,-.2f},SPRAY};};
        kid.at(YOU-.30f).right(wave(.2f)).face(BEAM).head(-.02f,0,.07f).over(.36f);
        for(int i=0;i<5;i++)kid.at(YOU+.10f+.21f*i).right(wave(i%2?1.f:-1.f)).over(.23f,0);
        army.at(142).face(DELIGHT).over(.05f);army.at(YOU-.3f).look(lens_(ARMY)).over(.5f);
        site.at(142).face(DELIGHT).right(DOWN).over(.05f);site.at(YOU-.1f).look(lens_(SITE)).over(.5f);
    }
    int cast()const override{return int(crowd.size());}
    void build(Mesh& g,int k,float t)override{
        dressed(g,parts[k],crowd[k].wears,t,{},[&](Mesh& m,const Pose&){if(k!=FATHER)stuntCard(m,card(k,t));});}
    // The far floods stand behind the march and edge everybody; a soft white from ahead shows their faces; the track glows red below.
    Light light(float,const Lens& l)override{
        Rig r;const V mid{0,1200,l.target.z-500};
        r.flood(unit(V{.46f,.60f,.74f}),V{1.42f,1.36f,1.26f}*.92f,mid,3400);
        r.light.skyRGB=V{.17f,.18f,.26f};
        r.light.rim=unit(V{-.40f,.62f,-.74f});r.light.rimRGB=V{1.05f,1.08f,1.2f}*1.5f;
        r.spot(V{0,-300,l.target.z+1500},mid,75,40,V{1.4f,.36f,.26f}*.30f,3200,0,.5f,.1f);
        return r.light;
    }
};
} // namespace jf::numbers
