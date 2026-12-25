#pragma once
// No. 02, And Yet: the places and the things. A stage somewhere above the Earth, about 1975: lit arches, a round table as
// big as a dance floor with the whole Earth inlaid in it, and round its rim the squares of the game, from two million years
// ago to now. The pieces are carved and polished, the way a good set of chessmen is.
#include "gods-art.hpp"
#include "world.hpp"
#include "company.hpp"

namespace jf::numbers {
struct GodsSets {
    GodsArt art;
    Score S{"and-yet"};
    float t0(const string& w,float from=0)const{return S.at(w,from);}
    // ---------------------------------------------------------------- the words it hangs on
    const float FABLE=t0("just a fable"),GAME=t0("a game"),GODS=t0("gods"),EVERY=t0("every god"),ME=t0("me",EVERY),APES=t0("apes",ME),MOVES=t0("it's going to"),MOVED=t0("moves",MOVES),BAG=t0("but i think"),HUSH=S.end("bag",BAG)+.16f,
        TIGER=t0("tigergod"),REDWOOD=t0("redwoodgod"),SCORPION=t0("scorpiongod"),ITCHING=t0("itching"),WHALE=t0("whalegod"),TRUCK=t0("pickup"),BACTERIA=t0("bacteriagod"),MUCK=t0("muck"),THEYLOOK=t0("then they look"),SKINNY=t0("skinny"),POX=t0("smallpoxgod"),INFECT=t0("i infect"),DIE=t0("die",INFECT),FORNOW=t0("i said",POX),TRICK=t0("the trick's"),BRAIN=t0("brain",TRICK),
        SNACK=t0("no claws"),NOSTING=t0("no sting"),COMEBACK=t0("no comeback"),SKY=t0("touch the sky"),BRAINS0=t0("brains",SKY),
        CH1=t0("and yet"),LIST1=t0("no claws",CH1),YET1B=t0("and yet",LIST1),TAMED=t0("tamed"),BUILT=t0("built",TAMED),AINT=t0("and they ain't",TAMED),WALKED=t0("walked"),BLOOD=t0("in their blood"),SPREAD_=t0("farms",TAMED)+.42f,YET1C=t0("and yet",WALKED),ECHO=t0("and yet",YET1C+.4f),DANCE=S.end("and yet",ECHO+.5f)+.05f,
        SIZE=t0("it ain't the size"),WIRING=t0("wiring"),BEAVER=t0("beaver"),GENES=t0("genes"),SEES=t0("human sees"),FIGURES=t0("figures"),DAMMING=t0("now we're damming"),CATCHING=t0("now we're catching"),TWOMOVES=t0("two moves"),PRED=t0("predict",TWOMOVES),STEER=t0("steer",TWOMOVES),KNOW=t0("predict",STEER+.2f),YELLOW=t0("yellow"),APPEAR=t0("appear"),FIND=t0("steer",KNOW),AIRPORT=t0("airport"),NERVE=t0("find the nerve"),ZILLION=t0("zillion"),PICK=t0("you pick"),RIGHTONE=t0("right one"),POWER=t0("that's the special"),
        CH2=t0("and yet",POWER),LIST2=t0("no claws",CH2),YET2B=t0("and yet",LIST2),TAMED2=t0("tamed",CH2),WALKED2=t0("walked",CH2),YET2C=t0("and yet",WALKED2),
        NEWGOD=t0("now a new god"),PIECE=t0("and its piece"),NOBODY=t0("no claws",NEWGOD),JUSTBRAIN=t0("just a brain"),MINE=t0("sound like mine"),CHIP=t0("and a computer chip"),FASTB=t0("fast brain"),LOWBALL=t0("lowball"),STILL=t0("still ten"),STATUES=t0("we're statues"),COPY=t0("copypaste"),MEMORY=t0("bigger memory"),UPGRADES=t0("upgrades"),MOLD=t0("breaks the"),SIX=t0("ai drew"),LAUGHED=t0("you laughed"),DUMB=t0("that's as dumb"),LONG=t0("it won't be long"),
        SEATS=t0("now we're the gods"),MACHINE=t0("and the comeback's"),CHATBOT=t0("it's just a chatbot"),YET3A=t0("and yet",CHATBOT),CANT=t0("it can't even"),YET3B=t0("and yet",CANT),DECADES=t0("it's decades"),YET3C=t0("and yet",DECADES),BLUE=t0("and yet",YET3C+.8f),BLUEYET=t0("yet",BLUE),
        LAST=t0("it's going to",BLUE),LASTBAG=t0("but i think",LAST),TAKES=S.end("bag",LASTBAG)+.2f,WHISPER=t0("said the ai"),DARK=203.3f;
    static float ss(float a,float b,float x){return smooth(sat((x-a)/(b-a)));}
    static float hop(float u,float h){return u<=0||u>=1?0:h*4*u*(1-u);}

    Paint gilt{0xe0a63c,BRASS,.26f},walnut{0x6a3a22,WOOD,.34f},cream{0xf6e6c6,MATTE,.36f},black{0x1b1620,GLAZE,.24f};

    // ================================================================ the board
    static constexpr V TC{0,0,-500};                              // the middle of the table
    static constexpr float R=1380,H=770,TRACK=1247,INNER=1150,OUTER=1345,MAP=1105,STEP=tau/26;
    static constexpr int START=-5,FIRE=-3,FARMS=-1,IRON=1,MOONSQ=3,NOW=5;
    static V on(float lon,float lat,float lift=0){float r=MAP*(90-lat)/152,a=(lon-15)*deg;return TC+V{r*sinf(a),H+lift,r*cosf(a)};}
    static V square(float k,float lift=0,float r=TRACK){float a=k*STEP;return TC+V{r*sinf(a),H+lift,r*cosf(a)};}
    struct Lamp_ {V at;float order,size;bool farm;};
    vector<Lamp_> towns;                                          // where people will be, one day
    Mesh land;
    void survey(){
        Scope top(land,Frame{});
        Dice d{1907};d();int n=0;
        for(auto& ring:coasts()){
            vector<P> q;
            for(size_t i=0;i<ring.size();i++){auto a=ring[i],b=ring[(i+1)%ring.size()];int k=std::max(1,int(hypotf(a.first-b.first,a.second-b.second)/3.f));for(int j=0;j<k;j++){float u=j/float(k);V p=on(mix(a.first,b.first,u),mix(a.second,b.second,u));q.push_back(P{p.x,-p.z});}}
            float area=0;for(size_t i=0;i<q.size();i++){P a=q[i],b=q[(i+1)%q.size()];area+=a.x*b.y-b.x*a.y;}if(area<0)std::reverse(q.begin(),q.end());
            const V tone=mix(rgb(0xa9863c),rgb(0x8d6a2c),.5f+.5f*sinf(n*2.4f));n++;
            uint32_t base=uint32_t(land.v.size());
            for(P p:q)land.v.push_back(Vertex(V{p.x,H+15,-p.y},Paint(tone,MATTE,.34f),Q{p.x,p.y,0,0},Y));
            for(auto i:Studio::ears(q))land.tri.push_back(base+i);
            const int m=int(q.size());
            land.patch(m,1,[&](float u,float v){P p=q[int(roundf(u*m))%m],a=q[(int(roundf(u*m))+m-1)%m],b=q[(int(roundf(u*m))+1)%m];V dir=unit(V{b.x-a.x,0,-(b.y-a.y)});return Vertex(V{p.x,H+15*v,-p.y},Paint(tone*.62f,MATTE,.4f),Q{},unit(cross(dir,Y)));},true);
            land.patch(m,6,[&](float u,float v){int i=int(roundf(u*m));P p=q[i%m],a=q[(i+m-1)%m],b=q[(i+1)%m];V dir=unit(V{b.x-a.x,0,-(b.y-a.y)}),o=unit(cross(dir,Y));float w=v*tau;V nn=o*cosf(w)+Y*sinf(w);return Vertex(V{p.x,H+15,-p.y}+nn*3.2f,gilt,Q{u*3000,v*20,0,0},nn);},true);
            // towns inside the coast
            P lo=q[0],hi=q[0];for(P p:q){lo=simd_min(lo,p);hi=simd_max(hi,p);}
            int want=int(fabsf(area)*.5f/2600);
            for(int i=0,g=0;i<want&&g<9000;g++){P p{mix(lo.x,hi.x,d()),mix(lo.y,hi.y,d())};if(!Studio::inside(q,p))continue;V w{p.x,H+15,-p.y};float lat=90-len(V{w.x-TC.x,0,w.z-TC.z})*152/MAP;if(lat>66&&d()<.93f)continue;
                float from=len(w-on(34,2,15))/2100;towns.push_back({w,sat(from+.16f*d.sym()),.7f+.6f*d(),d()<.34f});i++;}
        }
    }
    static V hub(){return TC+V{0,H,0};}
    void tile(Mesh& g,int which,float k,float lift)const{ // one square of the track, painted
        const auto& q=art.pieces[which];const float half=STEP*.485f;
        g.patch(16,4,[&](float u,float v){float a=k*STEP+mix(-half,half,u),r=mix(OUTER-5,INNER+5,v);return Vertex(TC+V{r*sinf(a),H+lift,r*cosf(a)},Paint(V{1,1,1},PRINT,.5f),art.uv(q,P{2+u*(q.w-4),2+v*(q.h-4)}),Y);});
    }
    // How far people have got: 0 nobody, 1 fires, 2 farms, 3 lights everywhere. blue: how much of the world is the new player's.
    void table(Mesh& g,float t,float reach,float blue,float beat)const{
        const float glow=.5f+.5f*beat;
        // the drum it stands on
        g.patch(360,14,[&](float u,float v){float a=u*tau,f=powf(fabsf(sinf(a*20)),.6f),r=R-150+26*f+70*powf(fabsf(2*v-1),4);V p=TC+V{r*sinf(a),v*(H-70),r*cosf(a)};return Vertex(p,Paint(mix(rgb(0x5e1230),rgb(0xc9343f),f),GLAZE,.22f),Q{u*8000,p.y,0,0});},true);
        for(int i=0;i<40;i++){float a=(i+.0f)*tau/40;auto rr=[&](float v){return R-146+70*powf(fabsf(2*v-1),4);};g.curve({four(TC+V{rr(0)*sinf(a),6,rr(0)*cosf(a)},11),four(TC+V{rr(.3f)*sinf(a),.3f*(H-70),rr(.3f)*cosf(a)},9),four(TC+V{rr(.7f)*sinf(a),.7f*(H-70),rr(.7f)*cosf(a)},9),four(TC+V{rr(1)*sinf(a),H-70,rr(1)*cosf(a)},11)},gilt,14,8);}
        Craft c(g);c.band(TC+Y*14.f,R-66,20,gilt,160,10);
        // the rim, with a row of lamps under its lip
        g.patch(200,16,[&](float u,float v){float a=u*tau,b=v*pi;float r=R+30*sinf(b),y=H-34-34*cosf(b)*1.0f;return Vertex(TC+V{r*sinf(a),y,r*cosf(a)},Paint(0x3a1220,GLAZE,.18f),Q{u*8600,v*90,0,0});},true);
        c.band(TC+Y*(H-2.f),R-8,11,gilt,200,10);c.band(TC+Y*(H-68.f),R+4,9,gilt,200,8);
        for(int i=0;i<78;i++){float a=(i+.5f)*tau/78;if(cosf(a)<-.3f)continue;float k=.35f+.9f*glow*((i+int(floorf(t*4)))%3==0);g.oval(TC+V{(R+31)*sinf(a),H-35,(R+31)*cosf(a)},{12,12,12},Paint(mix(V{1.5f,.92f,.38f},V{.4f,1.0f,1.9f},blue)*k,LAMP,.4f),10,8);}
        g.patch(200,1,[&](float u,float v){float a=u*tau,r=mix(OUTER,R-6,v);return Vertex(TC+V{r*sinf(a),H,r*cosf(a)},Paint(0x3a1220,GLAZE,.2f),Q{},Y);},true,-1);
        // the sea
        g.patch(160,26,[&](float u,float v){float a=u*tau,r=v*INNER;float ring=.5f+.5f*sinf(r*.045f);return Vertex(TC+V{r*sinf(a),H,r*cosf(a)},Paint(mix(rgb(0x0f4a63),rgb(0x15627a),ring)*mix(1.f,.45f,blue),GLAZE,.16f),Q{},Y);},true,-1);
        for(float lat:{60.f,30.f,0.f,-30.f})c.band(TC+Y*(H+.5f),MAP*(90-lat)/152,1.6f,Paint(0xd6b060,BRASS,.35f),160,6);
        for(int i=0;i<12;i++){float a=i*tau/12;g.rod(TC+V{40*sinf(a),H+.5f,40*cosf(a)},TC+V{INNER*sinf(a),H+.5f,INNER*cosf(a)},1.5f,Paint(0xd6b060,BRASS,.35f),6);}
        g.append(land);
        // the track
        for(int k=0;k<26;k++){int n=k>12?k-26:k;int which=n==START?0:n==FIRE?1:n==FARMS?2:n==IRON?3:n==MOONSQ?4:n==NOW?5:-1;
            if(which>=0)tile(g,art.square[which],float(n),4);
            else{const float half=STEP*.485f;V tone=rgb(k&1?0xf3d9a2:0xe2743a);g.patch(12,2,[&](float u,float v){float a=n*STEP+mix(-half,half,u),r=mix(OUTER-5,INNER+5,v);return Vertex(TC+V{r*sinf(a),H+3,r*cosf(a)},Paint(tone,MATTE,.4f),Q{},Y);});}
            float a=(n+.5f)*STEP;g.rod(TC+V{INNER*sinf(a),H+3,INNER*cosf(a)},TC+V{OUTER*sinf(a),H+3,OUTER*cosf(a)},4,gilt,8);}
        for(float r:{INNER,OUTER})c.band(TC+Y*(H+3.f),r,6,gilt,200,8);
        // people
        const V port=on(20,-60);
        for(auto& q:towns){
            float lit=sat(reach-q.order*.95f),farm=sat((reach-1-q.order*.7f)*3),city=sat((reach-2-q.order*.55f)*2.5f);
            float taken=ss(0,.08f,blue*1.25f-len(q.at-port)/2500);
            const float tw=.82f+.18f*sinf(t*(3+3*q.order)+q.at.x);
            if(q.farm&&farm>0){const float s=farm*(1-.0f*city);for(int k=0;k<3;k++){V o=q.at+V{(k-1)*13.f,0,4.f*(k&1)};g.rod(o,o+Y*(24*s+.1f),3.2f*s+.02f,Paint(0xe2b23c,MATTE,.5f),6);g.oval(o+Y*(27*s),{5*s+.02f,10*s+.02f,5*s+.02f},Paint(0xf2cf5a,MATTE,.5f),8,6);}continue;}
            const float r=(5.5f*q.size)*smooth(sat(lit*6))*(1+.25f*city);const V hot=mix(mix(V{2.2f,.80f,.18f},V{1.9f,1.45f,.72f},city),V{.35f,1.05f,2.2f},taken);
            g.oval(q.at+Y*(7*r/5.5f),{r+.02f,r*1.5f+.02f,r+.02f},Paint(hot*tw,LAMP,.4f),8,6);
        }
    }

    // ================================================================ the pieces
    void base(Mesh& g,Paint enamel)const{ // a turned foot, 30 high
        Craft c(g);c.spin({},{{0,0},{74,0},{78,4},{78,10},{70,16},{70,17},{64,22},{62,28},{60,30},{0,30}},walnut,48);c.band({0,12,0},77,3,gilt,48,8);c.band({0,23,0},66,3.4f,enamel,48,8);
    }
    // A carved limb: round, a soft bend at the joint, and domed at both ends so no cut edge ever shows.
    static void limb(Mesh& g,V a,V b,V c,float ra,float rb,float rc,Paint p){
        const float la=len(b-a),lc=len(c-b),bend=std::min({rb*1.5f,la*.45f,lc*.45f}),sa=la-bend,sc=lc-bend,arc=bend*1.7f,all=sa+arc+sc;const V d=unit(b-a,Y),e=unit(c-b,Y);
        g.tube(44,18,[&](float u){
            const float s=mix(-ra*.96f,all+rc*.96f,.5f-.5f*cosf(pi*u));                      // closer rings at the ends, for the domes
            const V o=s<sa?a+d*s:s>sa+arc?b+e*(bend+s-sa-arc):[&]{const float q=(s-sa)/arc;return mix(mix(b-d*bend,b,q),mix(b,b+e*bend,q),q);}();
            const float q=sat(s/all),half=sat((sa+arc*.5f)/all);float r=q<half?mix(ra,rb,smooth(q/half)):mix(rb,rc,smooth((q-half)/(1-half)));
            if(s<0)r=root(sq(ra)-sq(s));if(s>all)r=root(sq(rc)-sq(s-all));
            return four(o,std::max(r,.05f));},p,Z);
    }
    struct Folk {float up=0;V left{50,60,30},right{-50,60,30};float nod=0,turn=0;int suit=0;float glow=0,step=0,squash=0;}; // up: 0 an ape, 1 a person. hands: from the shoulder
    // The ape, and the person it turns into: one carved figure.
    V folkHand(const Folk& f,int i)const{const float hip=30+mix(72.f,112.f,f.up),tall=mix(84.f,82.f,f.up),lean=mix(.46f,.03f,f.up);V chest{0,hip+tall*cosf(lean),tall*sinf(lean)};float s=i?-1.f:1.f;return chest+V{s*mix(40.f,34.f,f.up),-6,0}+(i?f.right:f.left);}
    void folk(Mesh& g,const Folk& f)const{
        const bool suit=f.suit==1;const float e=f.up;
        Paint hide=suit?Paint(0xf2f1ec,MATTE,.34f):Paint(mix(rgb(0x6b3b22),rgb(0xdf9f33),e),GLAZE,.30f),face=Paint(mix(rgb(0xd9a578),rgb(0xf3cf7c),e),GLAZE,.32f),ink(0x1a1216,GLAZE,.1f);
        const float hip=30+mix(72.f,112.f,e),tall=mix(84.f,82.f,e),lean=mix(.46f,.03f,e),fat=suit?1.25f:1.f;
        V h0{0,hip,0},ch{0,hip+tall*cosf(lean),tall*sinf(lean)},ax=unit(ch-h0),fr=unit(cross(X,ax));
        g.curve({four(h0-ax*16.f,20*fat),four(h0,mix(35.f,27.f,e)*fat),four(mix(h0,ch,.5f),mix(39.f,27.f,e)*fat),four(ch-ax*6.f,mix(42.f,34.f,e)*fat),four(ch+ax*14.f,mix(26.f,18.f,e)*fat),four(ch+ax*24.f,9*fat)},hide,30,24,X);
        if(!suit){g.oval(mix(h0,ch,.52f)+fr*mix(17.f,-6.f,e),{mix(25.f,14.f,e),mix(38.f,28.f,e),mix(23.f,14.f,e)},face.tint(.94f),24,16);
            if(e>.45f){ // a red tunic, belted
                // One turned curve from the collar over round shoulders to a waist and out to a flared hem.
                const float k=smooth(sat((e-.45f)/.55f));constexpr int N=8;
                const V way[N]={ch+ax*24.f,ch+ax*18.f,ch+ax*6.f,ch-ax*12.f,mix(h0,ch,.46f),h0+ax*9.f,h0-Y*(14*k),h0-Y*(43*k)};const float ww[N]={12.5f,23,35.5f,36.5f,32,30,35.5f,45};
                auto along=[&](float q){int i=std::clamp(int(q),0,N-2);float w=q-i;auto at=[&](int j){j=std::clamp(j,0,N-1);return four(way[j],ww[j]);};auto A=at(i-1),B=at(i),C=at(i+1),D=at(i+2);return .5f*(2*B+(C-A)*w+(2*A-5*B+4*C-D)*w*w+(3*B-A-3*C+D)*w*w*w);};
                g.patch(72,56,[&](float u,float v){float a=u*tau;auto c=along(v*(N-1));float r=c.w*mix(.84f,1.f,k);r+=2.4f*sinf(a*10)*smooth(sat((v-.74f)/.26f));return Vertex(V(c.xyz)+V{r*sinf(a),0,r*mix(1.04f,.95f,smooth(sat(v*1.4f)))*cosf(a)},Paint(0xc9343f,GLAZE,.3f),Q{});},true);
                g.tube(40,8,[&](float u){float a=u*tau;V o=ch+ax*22.5f;return four(o+V{15.5f*sinf(a),0,13.f*cosf(a)}*mix(.84f,1.f,k),3.f);},Paint(0xf6e0a4,GLAZE,.2f));
                g.tube(40,10,[&](float u){float a=u*tau;V o=h0+ax*8.f;return four(o+V{32*sinf(a),0,29*cosf(a)}*mix(.84f,1.f,k),4.5f);},Paint(0xf6e0a4,GLAZE,.2f));}}
        for(int s:{-1,1}){
            V hipj=h0+V{s*mix(20.f,14.f,e),-6,0},ft{s*mix(36.f,20.f,e),40,mix(10.f,4.f,e)+s*18*f.step},kn=mix(hipj,ft,.5f)+V{s*mix(22.f,2.f,e),4,mix(24.f,7.f,e)};
            limb(g,hipj,kn,ft,mix(21.f,17.f,e)*fat,mix(17.f,13.f,e)*fat,mix(12.f,10.f,e)*fat,hide);
            g.oval(ft+V{s*2.f,-3,12},{mix(14.f,12.f,e)*fat,8,mix(25.f,21.f,e)},suit?hide:face,18,12);
            int i=s>0?0:1;V sh=ch+V{s*mix(40.f,34.f,e),-6,0},hand=folkHand(f,i),d=hand-sh;float l=len(d),arm=mix(66.f,50.f,e);V mid=(sh+hand)*.5f,out=unit(V{s*1.f,-.45f,-.35f});out=unit(out-unit(d)*dot(out,unit(d)));V el=mid+out*root(sat(1-sq(l/(2*arm)))*arm*arm);
            limb(g,sh,el,hand,mix(17.f,13.f,e)*fat,mix(14.f,11.f,e)*fat,mix(11.f,9.f,e)*fat,hide);
            if(e>.45f&&!suit){ // a short sleeve with a cream hem
                const float k=smooth(sat((e-.45f)/.55f));const V along=unit(el-sh,Y),end=sh+(el-sh)*(.62f*k);
                g.curve({four(sh-along*13.f,3),four(sh-along*8.f,13.5f),four(sh,17.5f),four(mix(sh,end,.5f),17.f),four(end,17.8f)},Paint(0xc9343f,GLAZE,.3f),24,20,Z);g.rod(end-along*2.5f,end+along*2.5f,18.4f,Paint(0xf6e0a4,GLAZE,.2f),24);
            }
            g.oval(hand+unit(hand-el)*8.f,{12.5f*fat,12.5f*fat,12.5f*fat},suit?Paint(0xc8ccd6,MATTE,.4f):face,16,12);
        }
        Scope head(g,Frame{ch+ax*18.f+V{0,mix(20.f,34.f,e),mix(18.f,3.f,e)}}.turn(Y,f.turn).turn(X,f.nod));
        if(suit){
            g.oval({0,4,0},{46,46,46},hide,36,24);g.patch(30,16,[&](float u,float v){float a=(u-.5f)*2.3f,b=(v-.5f)*1.5f;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};return Vertex(V{0,5,0}+n*48.f,Paint(0xe8a53a,GLAZE,.05f),Q{},n);});
            Craft c(g);c.box({0,-70,-44},{66,86,34},10,hide.tint(.94f));return;
        }
        const float r=mix(38.f,31.f,e);
        g.oval({0,2,-2},{r*.94f,r,r*.98f},hide,36,24);
        g.oval({0,-1,r*.42f},{r*.72f,r*.78f,r*.66f},face,30,20);                                    // the bare face
        g.oval({0,mix(-15.f,-11.f,e),r*mix(.80f,.62f,e)},{mix(24.f,14.f,e),mix(17.f,12.f,e),mix(19.f,13.f,e)},face.tint(1.05f),24,16);   // the muzzle
        g.oval({0,mix(14.f,11.f,e),r*.80f},{r*mix(.70f,.55f,e),mix(7.f,3.f,e),mix(9.f,3.f,e)},hide.tint(.92f),20,10); // the brow
        for(int s:{-1,1}){
            g.oval({s*r*.33f,mix(5.f,3.f,e),r*.99f},{4.6f,5.4f,4},ink,12,10);g.oval({s*r*.33f+1.6f,mix(7.f,5.f,e),r*.99f+3.4f},{1.4f,1.4f,1.2f},Paint(0xffffff,LAMP,.3f),6,4);
            g.oval({s*r*mix(1.02f,.92f,e),mix(2.f,0.f,e),-2},{mix(13.f,6.f,e),mix(15.f,9.f,e),5},face,16,10);
            if(e<.6f)g.oval({s*5.f,-9,r*.80f+18*(1-e)},{2.2f,1.8f,2},ink,8,6);
        }
        if(e>.5f){g.oval({0,-1,r*1.08f},{4.5f,6,6},face.tint(1.02f),12,8);g.patch(48,16,[&](float u,float v){float a=u*tau,b=mix(mix(-.42f,.62f,powf(.5f+.5f*cosf(a),.8f)),1.57f,v);V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};float k=1.10f+.035f*sinf(a*11+b*3)*cosf(b);return Vertex(V{0,2,-2}+n*(r*k*mix(.86f,1.f,sat(e*2-1))),Paint(0x9a5a1c,GLAZE,.35f),Q{});},true);}
        g.tube(14,6,[&](float u){float x=(2*u-1)*mix(12.f,8.f,e);return four(V{x,mix(-22.f,-15.f,e)+.035f*x*x,r*mix(.80f,.62f,e)+mix(17.f,12.f,e)-.03f*x*x},1.6f);},ink);
        if(f.glow>.01f)for(int i=0;i<34;i++){float z=-.2f+1.2f*(i+.5f)/34,a=i*2.39996f,q=sqrtf(std::max(0.f,1-z*z));V n{q*cosf(a),z,q*sinf(a)};V o=n*(r*1.12f);g.oval(o,{2.6f,2.6f,2.6f},Paint(V{2.4f,1.6f,.5f}*f.glow*(.6f+.4f*sinf(i*3.f+f.glow*9)),LAMP,.3f),6,4);}
    }
    void put(Mesh& g,float k,const Folk& f,float lift=0,float size=1,float yaw=0,float tip=0)const{Scope s(g,Frame{square(k,4+lift)}.turn(Y,k*STEP+yaw).turn(Z,tip)*Frame{{},X*size,Y*size,Z*size});base(g,Paint(0xc9343f,GLAZE,.2f));folk(g,f);}
    void tigerPiece(Mesh& g,Frame at,float t,float s=1)const{
        Scope o(g,at*Frame{{},X*s,Y*s,Z*s});base(g,Paint(0xee6a2a,GLAZE,.2f));Paint fur(0xe07a2a,MATTE,.3f),pale(0xf8e6c4,MATTE,.34f),ink(0x1c1418,MATTE,.35f);
        g.curve({four(V{0,40,-34},30),four(V{0,86,-26},42),four(V{0,132,4},40),four(V{0,164,16},28),four(V{0,176,18},14)},fur,26,24,X);g.oval({0,112,26},{24,46,20},pale,22,16);
        for(int k:{-1,1}){limb(g,{k*24.f,120,18},{k*27.f,80,30},{k*22.f,40,38},19,14,12,fur);g.oval({k*22.f,36,46},{14,9,18},pale,16,10);g.oval({k*36.f,52,-22},{20,24,34},fur,22,16);}
        g.curve({four(V{18,40,-60},8),four(V{64,44,-58},8),four(V{84,74,-40},8),four(V{76,104,-30},8),four(V{88,120,-26},3)},fur,24,10);
        Scope h(g,Frame{{0,198,24}}.turn(X,.05f*sinf(t)));tigerHead(g,.42f,fur,pale,ink,0);
    }
    // A tiger's head, 100 to a side; used on the piece and, larger, on the headdress.
    static void tigerHead(Mesh& g,float k,Paint fur,Paint pale,Paint ink,float roar){
        Scope s(g,Frame{{},X*k,Y*k,Z*k});
        g.oval({0,0,0},{92,82,84},fur,44,30);
        for(int e:{-1,1}){
            g.oval({e*30.f,-26,68},{36,30,30},pale,28,20);g.oval({e*62.f,-22,36},{36,40,34},pale.tint(.97f),24,16);                    // muzzle and cheeks
            g.oval({e*66.f,72,-8},{31,32,14},fur,24,16);g.oval({e*66.f,71,4},{20,22,9},pale,18,12);                                      // ears
            g.oval({e*36.f,20,68},{19,15,15},pale,20,14);g.oval({e*36.f,19,75},{13,12,11},Paint(0x9ccf3a,GLAZE,.06f),20,14);g.oval({e*36.f,19,83},{4.4f,8.5f,4.5f},ink,12,8);
            g.curve({Q{e*16.f,28,80,3},Q{e*34.f,38,80,6},Q{e*58.f,28,66,3}},ink,12,8);
            for(int i=0;i<3;i++){float y=6-i*21;auto on=[&](float x,float yy){float z=root(std::max(0.f,1-sq(x/94)-sq(yy/84)));return V{x,yy,z*86};};V a=on(e*90.f,y+8),b=on(e*78.f,y+2),c=on(e*62.f,y-1);g.curve({four(a,2),four(b,7),four(c,1.5f)},ink,12,8);}
            for(int i=0;i<3;i++)g.curve({Q{e*38.f,-24-7.f*i,94,1.6f},Q{e*84.f,-18-11.f*i,96,1.2f},Q{e*122.f,-14-17.f*i,82,.5f}},Paint(0xfff6e0,MATTE,.4f),10,5);
        }
        for(int i=0;i<3;i++){float w=46-13*i,y=56+11*i;auto on=[&](float x){float z=root(std::max(0.f,1-sq(x/94)-sq(y/84)));return V{x,y,z*86};};g.curve({four(on(-w),1.5f),four(on(-w*.4f)-Y*7.f,6.5f),four(on(0)-Y*11.f,7),four(on(w*.4f)-Y*7.f,6.5f),four(on(w),1.5f)},ink,20,8);}
        g.oval({0,-6,98},{15,10,8},Paint(0xd0556a,GLAZE,.2f),18,12);g.curve({Q{0,-14,98,2},Q{0,-28,98,2.4f}},ink,6,6);
        for(int e:{-1,1})g.curve({Q{0,-28,98,2.4f},Q{e*14.f,-37,96,2.6f},Q{e*30.f,-34,92,1.4f}},ink,10,6);
        g.oval({0,-46-16*roar,56},{30,16+6*roar,26},pale,24,16);
        for(int e:{-1,1})g.curve({Q{e*19.f,-36,90,7},Q{e*20.f,-54,92,5},Q{e*19.f,-72,88,.6f}},Paint(0xfffaf0,GLAZE,.15f),12,10);
    }
    void scorpionBody(Mesh& g,float t,Paint shell,float strike,bool claws)const{ // a segmented tail over the back, from the origin
        const V way[6]={{0,0,-10},{0,40,-74},{0,120,-104},{0,196,-78},{0,226,-14},{0,208,44+20*strike}};
        auto at=[&](float u){float x=u*5;int i=std::clamp(int(x),0,4);return cat(way[std::max(0,i-1)],way[i],way[i+1],way[std::min(5,i+2)],x-i);};
        for(int i=0;i<10;i++){float u=(i+.5f)/10;V p=at(u),d=unit(at(std::min(1.f,u+.03f))-at(std::max(0.f,u-.03f)));float r=mix(25.f,15.f,u);Frame f=Frame::look(p,d,X);Scope s(g,f);g.oval({0,0,0},{r,r,29},shell.tint(1+.10f*(i&1)),22,14);g.tube(24,6,[&](float v){float a=v*tau;return four(V{r*.99f*sinf(a),r*.99f*cosf(a),0},1.5f);},gilt);}
        V p=at(1),d=unit(at(1)-at(.96f));g.oval(p+d*12.f,{19,19,22},shell,22,14);V q=p+d*28.f;g.curve({four(q,10),four(q+d*18.f-Y*12.f,6),four(q+d*22.f-Y*36.f,.8f)},gilt,14,10);
        V drop=q+d*22.f-Y*(42+5*sinf(t*2));g.oval(drop,{6,9,6},Paint(V{.55f,1.9f,.35f},LAMP,.3f),12,10);
        if(claws)for(int s:{-1,1}){limb(g,{s*40.f,-4,30},{s*92.f,6,62},{s*86.f,4,112},11,10,11,shell);g.oval({s*84.f,6,132},{23,17,30},shell,22,14);const float o=.14f+.10f*sinf(t*3+s);for(int k:{-1,1})g.curve({Q{s*84.f+k*10.f,6,152,11},Q{s*84.f+k*(18+30*o),6,182,8},Q{s*84.f+k*4.f,6,208,1}},shell,14,10);}
    }
    void scorpionPiece(Mesh& g,Frame at,float t,float s=1)const{
        Scope o(g,at*Frame{{},X*s,Y*s,Z*s});base(g,Paint(0xe9d23c,GLAZE,.2f));Paint shell(0x2c2634,GLAZE,.18f);
        for(int i=0;i<6;i++)g.oval({0,64-2*fabsf(i-2.f),50.f-i*21},{38-3*fabsf(i-2.f),22,17},shell.tint(1+.12f*(i&1)),26,16);g.oval({0,64,66},{30,18,20},shell,22,14);for(int e:{-1,1})g.oval({e*9.f,78,78},{4,4,4},Paint(V{.55f,1.9f,.35f},LAMP,.3f),8,6);
        for(int k:{-1,1})for(int i=0;i<4;i++){float z=40-i*24;g.curve({Q{k*30.f,62,z,7},Q{k*66.f,82,z+(1.5f-i)*8,6},Q{k*78.f,34,z+(1.5f-i)*18,3}},shell,14,8);}
        Scope b(g,Frame{{0,62,-50}});scorpionBody(g,t,shell,0,false);Scope c(g,Frame{{0,2,50}}*Frame{{},X*.62f,Y*.62f,Z*.62f});
        for(int k:{-1,1}){limb(g,{k*40.f,-4,30},{k*92.f,6,62},{k*86.f,4,112},11,10,11,shell);g.oval({k*84.f,6,132},{23,17,30},shell,22,14);for(int j:{-1,1})g.curve({Q{k*84.f+j*10.f,6,152,11},Q{k*84.f+j*24.f,6,182,8},Q{k*84.f+j*4.f,6,208,1}},shell,14,10);}
    }
    // A sperm whale, nose to the actor's right, 200 long.
    static void whale(Mesh& g,float t,Paint skin,Paint belly){
        const float w=.10f*sinf(t*1.7f);
        g.patch(44,30,[&](float u,float v){ // blunt in front, tapering to the tail
            float a=v*tau,x=u;float r=x<.06f?root(sat(1-sq(1-x/.06f)))*44:44*(1-.12f*ss(.1f,.4f,x))*powf(sat((1-x)/.72f<1?(1-x)/.72f:1.f),.72f)+3*x;V o{-100+200*x,18*sq(x)*x*1.2f+w*60*sq(x)*x,0};
            V p=o+V{0,r*.94f*cosf(a),r*.80f*sinf(a)};float low=ss(-.2f,-.75f,cosf(a));return Vertex(p,Paint(mix(skin.c,belly.c,low*(1-ss(.5f,.9f,x))),GLAZE,.2f),Q{});},false,1);
        V tail{100,21.6f+w*60,0};for(int s:{-1,1})g.curve({four(tail-V{12,3,0},8),four(tail+V{10,8,s*20.f},11),four(tail+V{32,20,s*50.f},7),four(tail+V{40,28,s*62.f},.8f)},skin,16,12,Y,.62f);
        for(int s:{-1,1}){g.curve({Q{-38,-24,s*30.f,12},Q{-26,-44,s*54.f,10},Q{-8,-54,s*66.f,1}},skin.tint(.9f),14,10,X,.5f);g.oval({-58,-6,s*33.5f},{4.4f,4.8f,3},Paint(0x10131c,GLAZE,.05f),10,8);g.oval({-60,-4,s*36.f},{1.3f,1.3f,1},Paint(0xffffff,LAMP,.3f),6,4);}
        for(int s:{-1,1})g.curve({Q{-98,-20,s*8.f,1.6f},Q{-80,-25,s*24.f,1.8f},Q{-54,-18,s*32.f,1.4f}},Paint(0x0e1626,MATTE,.4f),14,6);
    }
    void whalePiece(Mesh& g,Frame at,float t,float s=1)const{Scope o(g,at*Frame{{},X*s,Y*s,Z*s});base(g,Paint(0x3a8fd0,GLAZE,.2f));g.rod({0,28,0},{0,72,0},9,gilt,12);Scope w(g,Frame{{0,112,0}}*Frame{{},X*1.05f,Y*1.05f,Z*1.05f});whale(g,t,Paint(0x24568f,GLAZE,.2f),Paint(0xcfe0e6,GLAZE,.2f));}
    // A redwood: a buttressed trunk, and boughs all the way up.
    static void redwood(Mesh& g,float t,float high,float r,float first,float sway){
        auto mid=[&](float v){return V{sway*sq(v)*sinf(t*.8f),v*high,sway*.5f*sq(v)*sinf(t*.63f+1)};};
        g.patch(56,40,[&](float u,float v){float a=u*tau,k=r*(1-.72f*v)*(1+.55f*expf(-v*high/(r*1.5f))*(.7f+.3f*sinf(a*5)))*(1+.055f*sinf(a*17+3*sinf(v*7))+.03f*sinf(a*31));V p=mid(v)+V{k*sinf(a),0,k*cosf(a)};float groove=.5f+.5f*sinf(a*17+3*sinf(v*7));return Vertex(p,Paint(mix(rgb(0x5c2516),rgb(0xb25b34),groove),MATTE,.5f),Q{});},true);
        const int n=int((1-first)*high/(r*.42f));Dice d{77};d();
        for(int i=0;i<n;i++){float v=mix(first,.99f,(i+.5f)/n),a=i*2.39996f,l=r*mix(3.0f,.7f,(v-first)/(1-first))*(.8f+.3f*d());V o=mid(v),x{sinf(a),0,cosf(a)};V tip=o+x*l+Y*(-l*.22f+4*sinf(t*1.3f+i));
            g.curve({four(o,r*.10f),four(mix(o,tip,.6f)+Y*(l*.06f),r*.06f),four(tip,r*.02f)},Paint(0x6a3420,MATTE,.5f),8,6);
            for(int k=0;k<4;k++){float q=.34f+k*.22f;V c=mix(o,tip,q)+Y*(l*.05f);float s=l*(.30f-.045f*k);V green=mix(rgb(0x1f5a34),rgb(0x5f9a48),d());g.oval(c+cross(Y,x)*(s*.4f*((k&1)?1.f:-1.f)),{s*.95f,s*.36f,s*.95f},Paint(green,MATTE,.6f),12,8);}}
        g.oval(mid(1),{r*.42f,r*1.0f,r*.42f},Paint(0x5f9a48,MATTE,.6f),12,10);
    }
    void redwoodPiece(Mesh& g,Frame at,float t,float s=1)const{Scope o(g,at*Frame{{},X*s,Y*s,Z*s});base(g,Paint(0x5f9a48,GLAZE,.2f));Scope u(g,Frame{{0,28,0}});redwood(g,t,330,24,.26f,3);}
    static void germ(Mesh& g,Frame at,float t,float l,float r,V tone,int seed,bool eyes=false){ // a rod-shaped cell with tails, lying along x
        Scope s(g,at);Dice d{uint32_t(seed*37+5)};d();const float w=.06f*sinf(t*5+seed);
        g.tube(26,20,[&](float u){float x=(2*u-1)*(l+r),c=std::max(0.f,fabsf(x)-l);return Q{x,14*w*sinf(u*5+t*4),0,root(std::max(0.f,r*r-c*c))+.1f};},Paint(tone,GLAZE,.10f));
        for(int i=0;i<16;i++){float x=(2*d()-1)*l,a=d()*tau;V n{0,sinf(a),cosf(a)};g.oval(V{x,0,0}+n*(r*.97f),{r*.12f,r*.12f,r*.12f},Paint(tone*1.35f,GLAZE,.2f),8,6);}
        for(int i=0;i<4;i++){float a=i*1.7f+seed;V o{-(l+r*.8f),r*.4f*sinf(a),r*.4f*cosf(a)};g.tube(26,6,[&](float u){return four(o+V{-u*l*1.5f,r*.5f*u*sinf(u*9-t*6+i),r*.5f*u*cosf(u*8-t*5+i*2)},r*.07f*(1-.7f*u));},Paint(tone*1.1f,GLAZE,.2f));}
        if(eyes)for(int e:{-1,1}){V q{l*.75f+e*r*.36f,r*.24f,r*.90f};g.oval(q,{r*.24f,r*.28f,r*.18f},Paint(0xfffaf0,GLAZE,.08f),14,10);g.oval(q+V{0,0,r*.13f},{r*.11f,r*.13f,r*.10f},Paint(0x14131c,GLAZE,.06f),10,8);}
    }
    void bacteriaPiece(Mesh& g,Frame at,float t,float s=1)const{Scope o(g,at*Frame{{},X*s,Y*s,Z*s});base(g,Paint(0x2fc0b2,GLAZE,.2f));{Craft c(g);c.spin({},{{0,30},{66,30},{72,36},{72,58},{67,58},{66,40},{0,38}},Paint(0xe8f4ee,GLAZE,.12f),48);}for(int i=0;i<5;i++){float a=i*1.26f;germ(g,Frame{{30*sinf(a),58+27.f*(i%3),26*cosf(a)}}.turn(Y,a*1.9f).turn(Z,.3f*sinf(i*2.f)),t,30,17,mix(rgb(0x1f9f96),rgb(0x7fd8a8),i/4.f),i+3,i==4);}}
    // The brick-shaped virus, covered in short ridges.
    static void pox(Mesh& g,float t,V size,V tone){
        const float wob=.03f*sinf(t*3);
        g.patch(70,40,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;auto sq_=[](float c){return copysignf(powf(fabsf(c),.55f),c);};V n{sq_(sinf(a))*sq_(cosf(b)),sq_(sinf(b)),sq_(cosf(a))*sq_(cosf(b))};
            float ridge=sinf(n.x*13+3*sinf(n.y*7+n.z*4))*sinf(n.y*12+3*sinf(n.z*6+n.x*5))*sinf(n.z*11+n.x*3+1);V p=n*size*(1+.045f*ridge+wob*n.y);float k=.5f+.5f*ridge;return Vertex(p,Paint(tone*mix(.62f,1.15f,k),GLAZE,.22f),Q{});},true);
    }
    void poxPiece(Mesh& g,Frame at,float t,float s=1)const{Scope o(g,at*Frame{{},X*s,Y*s,Z*s});base(g,Paint(0xd0a02c,GLAZE,.2f));Scope b(g,Frame{{0,78,0}}.turn(Y,.35f+.2f*sinf(t)));pox(g,t,{62,50,42},rgb(0xc9a03a));for(int e:{-1,1}){g.oval({e*17.f,8,44},{11,13,8},Paint(0xfffaf0,GLAZE,.08f),14,10);g.oval({e*17.f+3,8,51},{5,6,4},Paint(0x14131c,GLAZE,.06f),10,8);}}
    // The new player's piece: a cube drawn in light, with a lattice inside. No panes: at 16 samples glass sparkles.
    void mind(Mesh& g,Frame at,float t,float size,float bright,float grown=0)const{
        Scope o(g,at);const float h=size*.5f;const int n=4+int(roundf(3*grown));Craft c(g);Dice d{5150};d();
        const V hue{.30f,.95f,2.1f};
        auto node=[&](int i,int j,int k){float w=2*h*.80f/(n-1);return V{-h*.80f+i*w,h-h*.80f+k*w,-h*.80f+j*w};};
        for(int i=0;i<n;i++)for(int j=0;j<n;j++)for(int k=0;k<n;k++){float a=d(),b=d(),e=d();V p=node(i,j,k);float pulse=.25f+1.1f*powf(.5f+.5f*sinf(t*(3+5*a)+tau*b),4);float r=size*.016f*(1+.5f*pulse);g.oval(p,{r,r,r},Paint(hue*(bright*pulse),LAMP,.3f),8,6);
            if(i+1<n&&e<.8f)g.rod(p,node(i+1,j,k),size*.0042f,Paint(hue*(bright*.35f*pulse),LAMP,.3f),5);if(j+1<n&&a<.8f)g.rod(p,node(i,j+1,k),size*.0042f,Paint(hue*(bright*.35f*pulse),LAMP,.3f),5);if(k+1<n&&b<.8f)g.rod(p,node(i,j,k+1),size*.0042f,Paint(hue*(bright*.35f*pulse),LAMP,.3f),5);}
        for(int a:{-1,1})for(int b:{-1,1}){Paint e(V{.5f,1.0f,1.6f}*(.35f+.4f*bright),LAMP,.3f);const float r=size*.010f;g.rod({a*h,0,b*h},{a*h,size,b*h},r,e,8);g.rod({a*h,(b+1)*h,-h},{a*h,(b+1)*h,h},r,e,8);g.rod({-h,(b+1)*h,a*h},{h,(b+1)*h,a*h},r,e,8);}
    }

    // ================================================================ where it all happens
    static constexpr V MOON{1750,3050,-2750};static constexpr float MOONR=560;
    void moon(Mesh& g,V o,float r,float bright)const{
        static const auto pits=[]{vector<std::pair<V,float>> v;Dice d{69};d();for(int i=0;i<70;i++){float z=2*d()-1,a=d()*tau,q=sqrtf(1-z*z);v.push_back({V{q*cosf(a),z,q*sinf(a)},.05f+.22f*powf(d(),3)});}return v;}();
        const size_t from=g.v.size();
        g.patch(150,90,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};float h=0;for(auto& [c,w]:pits){float q=acosf(std::clamp(dot(n,c),-1.f,1.f))/w;if(q<1.3f)h+=w*(q<1?-.16f*(1-q*q)+.05f*q*q:.05f*(1-(q-1)/.3f));}
            float sea=.5f+.5f*sinf(n.x*4+2*sinf(n.y*3+1))*sinf(n.y*5+n.z*2);return Vertex(o+n*(r*(1+h)),Paint(mix(rgb(0x8f8673),rgb(0xcfc4a8),smooth(sea))*(1+5.5f*h),MATTE,.6f),Q{});},true);
        for(size_t i=from;i<g.v.size();i++)g.v[i].uv=Q{0,0,-4,bright};
    }
    static void stars(Mesh& g,float t,float bright,float z=-5400){Dice d{1234};d();for(int i=0;i<420;i++){float a=d(),b=d(),c=d();V p{(a-.5f)*19000,300+b*10500,z+60*c};float r=7+20*powf(c,5);g.oval(p,{r,r,r},Paint(mix(V{1.f,.86f,.62f},V{.7f,.84f,1.f},d())*(bright*(.3f+1.3f*c)*(.75f+.25f*sinf(t*(1+2*b)+i))),LAMP,.4f),6,4);}}
    // The sky and five lit arches. cold: 0 a party, 1 only the new player's light.
    void cosmos(Mesh& g,float t,float power,float cold,float beat)const{
        g.patch(2,40,[&](float u,float v){V k=v<.30f?mix(rgb(0xb8364e)*.55f,rgb(0x6a1f62)*.42f,v/.30f):mix(rgb(0x6a1f62)*.42f,rgb(0x0c0a26)*.55f,sat((v-.30f)/.45f));k=mix(k*(.25f+.75f*power),V{.010f,.026f,.060f}*(1.2f-v),cold);return Vertex(V{(u-.5f)*24000,-600+v*12500,-5600},Paint(k,LAMP,.5f),Q{},Z);});
        stars(g,t,.45f+.35f*power);
        const unsigned tone[5]={0x6a1f52,0xc92a63,0xee6a2a,0xf0b23a,0xfdeccb};
        for(int k=0;k<5;k++){
            const float r=3500-k*330,w=300,z=-3500-k*130,mid=900,l=2*mid+pi*r;Paint p(rgb(tone[k])*mix(1.f,.16f,cold),MATTE,.38f);
            auto at=[&](float u,float q,float d){float s=u*l;if(s<mid)return V{-q,s,z+d};if(s>l-mid)return V{q,l-s,z+d};float a=(s-mid)/r;return V{-q*cosf(a),mid+q*sinf(a),z+d};};
            auto nor=[&](float u){float s=u*l;if(s<mid)return V{-1,0,0};if(s>l-mid)return V{1,0,0};float a=(s-mid)/r;return V{-cosf(a),sinf(a),0};};
            g.patch(120,2,[&](float u,float v){return Vertex(at(u,mix(r+w*.5f,r-w*.5f,v),70),p,Q{},Z);},false,-1);
            g.patch(120,2,[&](float u,float v){return Vertex(at(u,r-w*.5f,mix(70.f,-70.f,v)),p.tint(.7f),Q{},-nor(u));},false,-1);
            if(k%2==1||k==4)for(int i=0;i<74;i++){float u=(i+.5f)/74;float on=power*(.40f+.75f*(((i+k)%3)==(int(floorf(beat))%3)));g.oval(at(u,r,86),{26,26,20},Paint(mix(V{1.8f,1.10f,.42f},V{.10f,.25f,.5f},cold)*(.05f+on),LAMP,.4f),10,8);}
        }
    }
    void floor_(Mesh& g,float cold)const{
        for(int i=0;i<40;i++){V k=mix(rgb(i&1?0x4a1640:0x2a0f33),V{.006f,.010f,.020f},cold*.8f);g.patch(3,12,[&](float u,float v){float a=(i+u)*tau/40,r=1000+v*6500;return Vertex(TC+V{r*sinf(a),0,r*cosf(a)},Paint(k,GLAZE,.22f),Q{},Y);},false,-1);}
        Craft c(g);c.band(TC+Y*2.f,2520,10,gilt,200,6);
    }
    // ---------------------------------------------------------------- round the table
    static constexpr int SEATS_=7;
    static constexpr float ANGLE[SEATS_]={-54,-33,10,-12,31,50,-99};  // tiger, scorpion, whale, redwood, bacteria, smallpox, ape
    static V seat(int k,float r=1770){float a=ANGLE[k]*deg;return TC+V{r*sinf(a),0,-r*cosf(a)};}
    static float facing_(int k){return -ANGLE[k]*deg*.55f;}
    void throne(Mesh& g,int k,float power,float beat)const{
        const unsigned tone[7]={0xe0662a,0x2c2736,0x23589c,0x8a4128,0x1f9a90,0xc0902c,0x8a5a34};const float hi[7]={2150,2050,2260,2760,1840,1840,1500},w=k==6?300:360;
        float a=ANGLE[k]*deg;Scope s(g,Frame{seat(k,2170)}.turn(Y,-a*.80f));const float top=hi[k]-w;
        auto edge=[&](float u,float in){float l=2*top+pi*w,q=u*l,r=w-in;if(q<top)return V{-r,q,0};if(q>l-top)return V{r,l-q,0};float b=(q-top)/w;return V{-r*cosf(b),top+r*sinf(b),0};};
        g.patch(60,10,[&](float u,float v){V e=edge(u,30);V p=mix(V{0,std::min(e.y,top),0},e,v);float tuft=10*cosf(p.x*.036f)*cosf(p.y*.036f);return Vertex(p+Z*(36+tuft),Paint(rgb(tone[k])*(.80f+.02f*tuft),VELVET,.7f),Q{p.x,p.y,1,0});},false,1);
        g.tube(80,10,[&](float u){return four(edge(u,10)+Z*34.f,24);},k==6?walnut:gilt);
        g.patch(60,1,[&](float u,float v){return Vertex(edge(u,0)+Z*mix(30.f,-60.f,v),Paint(rgb(tone[k])*.5f,MATTE,.5f),Q{});});
        if(k!=6)for(int i=0;i<27;i++){V o=edge((i+.5f)/27,10);g.oval(o+Z*58.f,{13,13,13},Paint(V{1.9f,1.2f,.46f}*(.05f+power*(.45f+.7f*((i+int(floorf(beat)))%2))),LAMP,.4f),10,8);}
    }
    // Something for a small god to stand on: a buttoned pouffe.
    void pouffe(Mesh& g,int k)const{Craft c(g);V o=seat(k);Paint q(k==4?0x137a74:0xa87a24,GLAZE,.34f);c.spin(o,{{0,0},{250,0},{262,16},{262,40},{246,50},{262,90},{270,180},{262,270},{236,312},{160,326},{0,PERCH}},q,56);c.band(o+Y*45.f,250,9,gilt,56,8);for(int i=0;i<12;i++){float a=i*tau/12;c.stud(o+V{267*sinf(a),180,267*cosf(a)},10,8,gilt);}}
    static constexpr float PERCH=330;
    void plates(Mesh& g,int only=-1)const{for(int k=0;k<7;k++){if(only>=0&&k!=only)continue;float a=ANGLE[k]*deg;V o=TC+V{(R-160)*sinf(a),H+4,-(R-160)*cosf(a)};Scope s(g,Frame{o}.turn(Y,-a*.35f).turn(X,-.20f));art.flat(g,art.plate[k],Frame{},.74f,10);}}
    // The new player's chair: tall, plain and dark, with a line of light round it. Nobody is ever seen in it.
    void chair(Mesh& g,Frame at,float glow)const{
        Scope s(g,at);Craft c(g);Paint slate(0x151b28,STEEL,.30f);const V hue{.30f,.95f,2.1f};
        c.box({0,470,0},{640,70,560},16,slate);c.box({0,1010,-262},{640,1160,60},22,slate);for(int x:{-1,1})for(int z:{-1,1})c.box({x*285.f,225,z*240.f},{46,450,46},8,slate);
        Paint line(hue*(.04f+glow),LAMP,.3f);
        for(int f:{-1,1}){float z=-262+f*31.5f;for(int x:{-1,1})g.rod({x*300.f,460,z},{x*300.f,1570,z},4.5f,line,8);g.rod({-300,1570,z},{300,1570,z},4.5f,line,8);}
        g.rod({-300,506,268},{300,506,268},4.5f,line,8);
    }

    // ================================================================ what the gods wear
    static Frame crownAt(const Pose& p,Role who){return p.skull(who)*Frame{{0,66,-13}}.turn(X,-.07f);}
    // A gilded coronet round the hair, closed above; everything else stands on it.
    void coronet(Mesh& g,Paint cap,Paint gem,float flare=1.12f,int points=0)const{
        auto wall=[&](float a,float v){float r=mix(1.f,flare,v);return V{106*r*sinf(a),v*52-6+(points?12*v*v*cosf(a*points):0),118*r*cosf(a)};};
        g.patch(80,8,[&](float u,float v){V p=wall(u*tau,v);return Vertex(p+unit(V{p.x,0,p.z})*(2+2.5f*sinf(v*pi)),gilt,Q{u*700,v*60,0,0});},true);
        for(float v:{0.f,1.f})g.tube(80,8,[&](float u){return four(wall(u*tau,v),4.4f);},gilt);
        g.patch(56,14,[&](float u,float v){float a=u*tau,b=v*pi*.5f;return Vertex(V{106*flare*.97f*cosf(b)*sinf(a),34+54*sinf(b),118*flare*.97f*cosf(b)*cosf(a)},cap,Q{u*700,v*120,1,0});},true);
        for(int i=0;i<13;i++){float a=(i-6)*.24f;V p=wall(a,.5f),o=unit(V{p.x,0,p.z});g.oval(p+o*4.f,{i==6?13.f:7.f,i==6?15.f:7.f,6},i==6?gem:Paint(0xfff3dc,GLAZE,.1f),16,12);}
    }
    // A physicist's hair: white, thick and in every direction.
    static void mane(Mesh& g,const Pose& p,Role who){
        Scope s(g,p.skull(who));Dice d{1905};d();
        for(int i=0;i<620;i++){
            const float y=mix(-.42f,.98f,d()),a=d()*tau,q=sqrtf(1-y*y),e=d(),k=d();V n{q*sinf(a),y,q*cosf(a)};if(n.z>.30f&&y<.62f)continue;if(n.z>.05f&&y<.05f)continue;
            const V c{0,52,-16},root=c+V{n.x*90,n.y*104,n.z*101};V out=unit(n+V{.35f*d.sym(),.28f+.3f*d.sym(),.35f*d.sym()-.10f});const float l=(38+44*e)*(y<0?.9f:1);
            const V side=unit(cross(out,V{.2f,.3f,1.f})+V{.001f,0,0});const float bend=(k-.5f)*34;
            V mid=root+out*(l*.55f)+side*bend+V{0,8,0},tip=root+out*l+side*(bend*.35f)+V{n.x*12,-20*k,8*d.sym()};
            g.curve({four(root,6.5f),four(mid,6.2f),four(tip,1.8f)},Paint(V{1.25f,1.23f,1.18f}*(.74f+.36f*k),HAIR,.55f),8,5);
        }
    }
    void crown(Mesh& g,int god,const Pose& p,Role who,float t)const{
        Scope s(g,crownAt(p,who));
        if(god==0){ // the tiger
            coronet(g,Paint(0x8a2f14,VELVET,.6f),Paint(0x9ccf3a,GLAZE,.06f));
            for(int ring:{1,0}){int n=ring?19:15;for(int i=0;i<n;i++){float a=(i-(n-1)*.5f)*(ring?.205f:.235f),l=ring?168:128;V d{sinf(a),cosf(a),0},o{0,126,ring?-16.f:6.f};unsigned k=ring?(i&1?0x1c1418:0xe9812c):(i&1?0xfbe8c6:0xee9a3c);g.curve({four(o+d*58.f,13),four(o+d*(58+l*.4f)+Z*4.f,19),four(o+d*(58+l*.8f)-Z*4.f,12),four(o+d*(58.f+l)-Z*10.f,1)},Paint(k,MATTE,.34f),16,12,Z,.34f);}}
            Scope h(g,Frame{{0,126,34}}.turn(X,.10f));tigerHead(g,1.02f,Paint(0xe9812c,MATTE,.28f),Paint(0xfcecd0,MATTE,.32f),Paint(0x1c1418,MATTE,.3f),0);
        }else if(god==1){ // the scorpion
            coronet(g,Paint(0x1a1620,VELVET,.5f),Paint(V{.55f,1.9f,.35f},LAMP,.3f));Paint shell(0x2c2634,GLAZE,.16f);
            for(int i=0;i<4;i++)g.oval({0,88+6.f*i,46.f-i*34},{58-7.f*i,26,26},shell.tint(1+.14f*(i&1)),28,16);
            Scope b(g,Frame{{34,96,-40}}.turn(Y,-.95f)*Frame{{},X*1.62f,Y*1.62f,Z*1.62f});scorpionBody(g,t,shell,0,false);
        }else if(god==2){ // the whale
            coronet(g,Paint(0x143a6e,VELVET,.6f),Paint(0x7fd0f0,GLAZE,.06f));
            for(int k=0;k<3;k++)g.tube(80,8,[&](float u){float a=u*tau,r=1.16f+.08f*k;return four(V{112*r*sinf(a),50+k*17+10*sinf(a*8+t*2+k),124*r*cosf(a)},9-k*1.6f);},Paint(k==1?0xe8f4f0:0x3a9ac8,GLAZE,.12f));
            Scope w(g,Frame{{0,152+6*sinf(t*1.3f),6}}.turn(Z,.05f*sinf(t*1.1f))*Frame{{},X*1.75f,Y*1.75f,Z*1.75f});whale(g,t,Paint(0x24568f,GLAZE,.18f),Paint(0xd6e6ea,GLAZE,.18f));
            for(int i=0;i<16;i++){float u=t*.7f+i/16.f;u-=floorf(u);float a=i*2.4f;g.oval({-66+26*u*sinf(a),42+92*u*(1.5f-u),26*u*cosf(a)},{3.2f*(1-u*.6f),3.6f*(1-u*.6f),3.2f*(1-u*.6f)},Paint(0xd8f0ff,GLAZE,.05f),8,6);}
        }else if(god==3){ // the redwood
            coronet(g,Paint(0x3f7d4a,VELVET,.7f),Paint(0x5f9a48,GLAZE,.1f));
            for(int i=0;i<12;i++){float a=i*tau/12;g.curve({four(V{58*sinf(a),92,62*cosf(a)},16),four(V{104*sinf(a+.1f),70,112*cosf(a+.1f)},11),four(V{128*sinf(a+.2f),38,138*cosf(a+.2f)},3)},Paint(0x7a3a22,MATTE,.5f),12,10);}
            Scope u(g,Frame{{0,72,0}});redwood(g,t,2900,66,.20f,30);
        }else if(god==4){ // bacteria
            coronet(g,Paint(0x11605f,VELVET,.6f),Paint(0x7ff0d8,GLAZE,.06f));
            for(int i=0;i<8;i++){float a=i*tau/8+.2f,b=.10f*sinf(t*2+i);germ(g,Frame{{(i<5?84.f:34.f)*sinf(a*1.6f),(i<5?96.f:142.f)+9*sinf(t*2.4f+i),(i<5?84.f:34.f)*cosf(a*1.6f)}}.turn(Y,a*2.3f+b).turn(Z,.35f*sinf(i*2.f)),t,34,21,mix(rgb(0x1f9f96),rgb(0x8fe0a8),(i%4)/3.f),i+1,i==0||i==6);}
        }else if(god==5){ // smallpox
            coronet(g,Paint(0x6a4a12,VELVET,.6f),Paint(0xf2d04a,GLAZE,.06f));Scope b(g,Frame{{0,150+5*sinf(t*2.2f),0}}.turn(Z,.08f*sinf(t*1.9f)).turn(Y,.35f));pox(g,t,{104,82,74},rgb(0xd2a83c));
            for(int i=0;i<9;i++){float a=i*.7f+t*.5f;g.oval({148*sinf(a),10+30*sinf(i*2.f+t),128*cosf(a)},{11,9,9},Paint(0xd2a83c,GLAZE,.2f),10,8);}
        }else{ // the ape: a small plain crown, a little too big for him
            coronet(g,Paint(0x7a2a1c,VELVET,.7f),Paint(0xc9343f,GLAZE,.06f),1.10f,9);
            Scope h(g,Frame{{0,30,128}}.turn(X,-.10f)*Frame{{},X*.62f,Y*.62f,Z*.62f});Paint hide(0x6b3b22,MATTE,.3f),face(0xe0ae7c,MATTE,.32f),ink(0x1a1216,GLAZE,.1f);
            g.oval({0,0,0},{40,38,24},hide,28,18);g.oval({0,-3,14},{28,28,16},face,24,16);g.oval({0,-15,24},{18,12,12},face.tint(1.05f),20,12);for(int e:{-1,1}){g.oval({e*41.f,2,-4},{13,15,6},face,16,10);g.oval({e*12.f,5,27},{4,5,4},ink,10,8);}
        }
    }
    // A wide collar standing up behind the head.
    void collar(Mesh& g,int god,const Pose& p,Role who)const{
        const unsigned a_[7]={0xe9812c,0x2c2634,0x2a69b0,0x7a3a22,0x1f9f96,0xd2a83c,0xf0b23a},b_[7]={0x1c1418,0xe9d23c,0xdcecf0,0x5f9a48,0xbff0dc,0x7a5316,0xc9343f};
        const float k=who==ADA?.62f:who==JUNE?.92f:1.f;const Frame& c=p.bone[CHEST];V neck=p.bone[NECK].o;Scope s(g,Frame{neck-c.y*(26*k),c.x,c.y,c.z});
        auto at=[&](float u,float v){float a=mix(-2.30f,2.30f,u)+pi,wide=cosf((u-.5f)*pi);float r=k*mix(94.f,238.f,v),up=k*(mix(8.f,190.f,v)*powf(sat(wide),.7f)+18*sinf(v*pi)-6);float sc=1+.05f*v*fabsf(sinf(u*pi*9));return V{r*sc*sinf(a)*1.10f,up*sc,r*sc*cosf(a)*.62f-20*k};};
        for(int f:{0,1})g.patch(108,12,[&](float u,float v){int stripe=int(u*18);V tone=rgb(stripe&1?b_[god]:a_[god]);V q=at(u,v),n=unit(cross(at(std::min(1.f,u+.004f),v)-at(std::max(0.f,u-.004f),v),at(u,std::min(1.f,v+.02f))-at(u,std::max(0.f,v-.02f))));if(dot(n,V{0,.55f,.8f})<0)n=-n;if(f)n=-n;return Vertex(q+n*2.2f,Paint(tone,f?MATTE:GLAZE,f?.5f:.24f),Q{},n);});
        g.tube(120,8,[&](float u){return four(at(u,1),4.6f*k);},gilt);for(int e:{0,1})g.tube(16,8,[&](float v){return four(at(float(e),v),4.6f*k);},gilt);
    }
    void talons(Mesh& g,const Pose& p,float size=1)const{for(int h:{0,1})for(int d=0;d<5;d++){V a=p.finger[h][d][2].xyz,b=p.finger[h][d][3].xyz,x=unit(b-a);V palm=-V(p.bone[h?WRIST_R:WRIST_L].y);g.curve({four(b-x*13.f,9.5f),four(b+x*8.f,9),four(b+x*(34*size)+palm*(7*size),5.5f),four(b+x*(56*size)+palm*(26*size),.6f)},gilt,14,10);}}

    // ================================================================ things
    static float fold(V n){float a=n.x*6+3.2f*sinf(n.y*4.4f+n.z*2.3f),b=n.y*7+2.8f*sinf(n.z*4.6f+n.x*3.1f),c=n.z*6.4f+2.9f*sinf(n.x*4.1f+n.y*3.7f);return fabsf(sinf(a)*.45f+sinf(b)*.42f+sinf(c)*.45f);}
    // A brain `r` across the middle; wired: gold threads that light up.
    void brain(Mesh& g,Frame at,float r,V tone,float wired,float t)const{
        Scope s(g,at);
        for(int k:{-1,1})g.patch(210,120,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};float f=fold(n+V{k*.7f,0,0}),dip=ss(.0f,.30f,f);V q=n*V{.60f,.72f,1.0f};q.y=q.y<-.40f?-.40f+(q.y+.40f)*.35f:q.y;V w=q*(r*(.93f+.085f*dip))+V{k*r*.40f,r*.46f,0};w.x=k>0?std::max(w.x,2.f):std::min(w.x,-2.f);return Vertex(w,Paint(tone*mix(.50f,1.06f,dip),GLAZE,.30f),Q{});},true);
        g.oval({0,r*.08f,-r*.62f},{r*.42f,r*.26f,r*.34f},Paint(tone*.86f,GLAZE,.3f),28,16);
        if(wired>.01f){Dice d{42};d();for(int i=0;i<60;i++){float z=.05f+.95f*d(),a=d()*tau,q=sqrtf(1-z*z);V n{q*sinf(a),z,q*cosf(a)};V m=unit(n+V{.7f*d.sym(),.3f*d.sym(),.7f*d.sym()});auto up=[&](V w){w=unit(w);w.y=std::max(w.y,.05f);return V{w.x*1.02f,.46f+w.y*.76f,w.z*1.04f}*r;};float k=wired*(.35f+.9f*powf(.5f+.5f*sinf(t*6+i*1.3f),3));g.tube(14,5,[&](float u){return four(up(mix(n,m,u)),r*.012f);},Paint(V{2.3f,1.5f,.45f}*k,LAMP,.3f));g.oval(up(n),{r*.026f,r*.026f,r*.026f},Paint(V{2.6f,1.8f,.6f}*k,LAMP,.3f),8,6);}}
    }
    static void wheel(Mesh& g,V o,float r,float w,Paint rubber,Paint hub){Scope s(g,Frame{o}.turn(Z,pi*.5f));Craft c(g);c.cylinder({0,-w*.5f,0},r,w,rubber,32,r*.16f);for(int k:{-1,1})c.cylinder({0,k>0?w*.5f-2:-w*.5f-4,0},r*.58f,6,hub,28,2);}
    // A 1970s pickup, 620 long, nose to -x.
    void pickup(Mesh& g,Frame at)const{
        Scope s(g,at);Craft c(g);Paint body(0xe0662a,GLAZE,.18f),band_(0xf6e6c6,GLAZE,.2f),chrome(0xd8dce2,STEEL,.18f),glass_(0x24384a,GLAZE,.06f),rubber(0x1c1a20,MATTE,.6f);
        c.box({0,112,0},{620,96,250},20,body);c.box({0,96,0},{626,26,254},6,band_);c.box({-196,164,0},{220,36,234},14,body);
        c.box({-62,212,0},{178,104,222},30,body);c.box({-150,214,0},{10,70,186},4,glass_);for(int k:{-1,1})c.box({-62,216,k*111.f},{122,60,5},3,glass_);
        for(int k:{-1,1})c.box({168,184,k*114.f},{276,62,20},8,body);c.box({302,184,0},{18,62,246},8,body);c.box({168,162,0},{270,8,214},2,Paint(0x3a2a24,MATTE,.6f));
        for(int x:{-196,190})for(int k:{-1,1}){Scope w(g,Frame{{float(x),58,k*112.f}}.turn(Y,pi*.5f));wheel(g,{},56,44,rubber,chrome);}
        c.box({-314,76,0},{16,26,262},6,chrome);c.box({-312,122,0},{10,40,150},4,chrome);for(int k:{-1,1})g.oval({-312,122,k*98.f},{8,20,20},Paint(V{1.8f,1.5f,.9f},LAMP,.2f),16,12);
    }
    // A pair of scales with a brass beam. tip: + down on the actor's left.
    struct Pans {V l,r;};
    Pans scales(Mesh& g,Frame at,float tip)const{
        Scope s(g,at);Craft c(g);c.spin({},{{0,0},{190,0},{196,10},{186,26},{120,40},{48,60},{26,90},{22,300},{30,520},{22,560},{0,566}},gilt,48);
        Frame b=Frame{{0,560,0}}.turn(Z,-tip);V a=b.at({430,-10,0}),d=b.at({-430,-10,0});g.curve({four(d,8),four(b.at({-220,16,0}),12),four(b.at({0,30,0}),17),four(b.at({220,16,0}),12),four(a,8)},gilt,40,14);g.oval({0,592,0},{26,32,26},gilt,24,16);
        Pans p;for(int k:{0,1}){V o=k?d:a;V pan=o-Y*330;for(int i=0;i<3;i++){float w=i*tau/3+.5f;g.rod(o,pan+V{176*sinf(w),14,176*cosf(w)},2.4f,gilt,6);}Scope q(g,Frame{pan});c.spin({},{{0,-26},{70,-24},{140,-10},{182,14},{186,16},{182,20},{140,0},{70,-12},{0,-14}},gilt,56);(k?p.r:p.l)=pan-Y*12;}
        p.l=at.at(p.l);p.r=at.at(p.r);return p;
    }
    void beaver(Mesh& g,Frame at,float t,float s,float chew)const{
        Scope o(g,at*Frame{{},X*s,Y*s,Z*s});Paint fur(0x7a4526,MATTE,.38f),pale(0xb07a4a,MATTE,.4f),ink(0x1a1216,GLAZE,.1f);const float nod=.13f*chew*sinf(t*19);
        g.curve({four(V{0,56,-66},44),four(V{0,84,-30},64),four(V{0,118,8},58),four(V{0,152,26},40),four(V{0,166,32},18)},fur,28,26,X);g.oval({0,92,34},{40,48,26},pale,24,16);
        g.patch(24,14,[&](float u,float v){float a=u*tau,l=v;float w=42*powf(sinf(pi*std::min(1.f,.14f+l*.86f)),.6f);return Vertex(V{w*sinf(a),26+8*cosf(a)-6*l+18*sinf(t*2)*l*l,-84-130*l},Paint(0x3c2a28,MATTE,.4f),Q{});},true);
        for(int k:{-1,1}){g.oval({k*36.f,24,4},{20,14,36},Paint(0x3c2a28,MATTE,.4f),18,12);limb(g,{k*40.f,122,24},{k*52.f,96,58},{k*20.f,102,84},17,14,12,fur);}
        Scope h(g,Frame{{0,178,46}}.turn(X,.10f+nod));g.oval({0,0,0},{50,46,52},fur,32,22);g.oval({0,-16,40},{33,25,25},pale,26,16);g.oval({0,-2,64},{13,9,8},ink,16,10);
        for(int k:{-1,1}){g.oval({k*42.f,34,-10},{14,15,8},fur.tint(.9f),16,10);g.oval({k*24.f,12,41},{6.4f,7.4f,5},ink,12,8);g.oval({k*24.f+2,15,45},{2,2,1.5f},Paint(0xffffff,LAMP,.3f),6,4);}
        Craft c(g);for(int k:{-1,1})c.box({k*6.f,-37,58},{11,26,6},2,Paint(0xf6e2a0,GLAZE,.2f));
    }
    static void log_(Mesh& g,V a,V b,float r){g.rod(a,b,r,Paint(0x8a5a34,MATTE,.6f),14);V d=unit(b-a);for(int e:{0,1}){V o=e?b+d*1.f:a-d*1.f;g.oval(o,{r*.90f,r*.90f,r*.90f},Paint(0xe2b878,MATTE,.6f),12,8);}}
    void trafficLight(Mesh& g,V o,int lit)const{ // 0 red 1 yellow 2 green
        Craft c(g);g.rod(o,o+Y*1500,26,Paint(0x2c3040,STEEL,.35f),20);c.box(o+Y*1880,{270,770,190},40,Paint(0x24262f,GLAZE,.3f));
        const V hue[3]={{2.6f,.30f,.18f},{2.7f,1.75f,.22f},{.35f,2.2f,.75f}};
        for(int i=0;i<3;i++){V p=o+V{0,2120-240.f*i,98};bool on=i==lit;g.oval(p,{86,86,26},on?Paint(hue[i],LAMP,.2f):Paint(hue[i]*.05f,GLAZE,.15f),32,18);g.patch(24,3,[&](float u,float v){float a=mix(-1.7f,1.7f,u);return Vertex(p+V{98*sinf(a),98*cosf(a),v*90},Paint(0x24262f,MATTE,.4f),Q{});},false,1);}
    }
    // An open car, 2.2 m long, nose along +z; the driver sits at the origin.
    void convertible(Mesh& g,Frame at,float turn,float t)const{
        Scope s(g,at);Craft c(g);Paint body(0xc92a63,GLAZE,.14f),cream_(0xf9e8c8,GLAZE,.2f),chrome(0xdfe3e8,STEEL,.16f),hide(0xf0dcb8,MATTE,.5f),rubber(0x1c1a20,MATTE,.6f);const float j=3*sinf(t*23);
        Scope b(g,Frame{{0,j,0}});
        c.box({0,330,700},{1120,260,900},90,body);c.box({0,250,0},{1130,250,700},50,body);c.box({0,330,-520},{1120,280,560},90,body);for(int k:{-1,1}){c.box({k*540.f,430,60},{70,150,760},30,body);c.box({k*566.f,300,140},{12,34,1900},5,chrome);}
        c.box({0,420,-250},{960,520,150},50,hide);c.box({0,250,-60},{960,110,420},40,hide);c.box({0,480,330},{980,110,90},30,cream_);
        const float rail=738;for(int k:{-1,1})g.rod({k*480.f,520,360},{k*448.f,rail,301},15,chrome,12);g.rod({-448,rail,301},{448,rail,301},14,chrome,12);/* a low screen: her face is clear above it */g.rod({-485,528,362},{485,528,362},12,chrome,12);
        c.box({0,210,1170},{1140,70,50},20,chrome);c.box({0,345,1150},{560,120,30},14,chrome);for(int i=-6;i<=6;i++)c.box({i*42.f,345,1167},{12,100,8},2,Paint(0x24262f,GLAZE,.3f));
        for(int k:{-1,1}){g.oval({k*430.f,350,1140},{74,74,34},chrome,28,16);g.oval({k*430.f,350,1158},{58,58,24},Paint(V{1.7f,1.5f,1.0f},LAMP,.2f),26,14);for(float z:{-560.f,760.f}){wheel(g,{k*520.f,150,z},150,110,rubber,chrome);}}
        // the wheel in her hands
        Scope w(g,Frame{WHEEL}.turn(X,-.95f).turn(Y,-turn));g.tube(48,12,[&](float u){float a=u*tau;return four(V{WHEELR*sinf(a),0,WHEELR*cosf(a)},13);},cream_);for(int i=0;i<3;i++){float a=i*tau/3+pi;g.rod({},V{WHEELR*sinf(a),0,WHEELR*cosf(a)},9,chrome,10);}g.oval({},{44,16,44},chrome,24,12);
    }
    static constexpr V WHEEL{0,640,215};static constexpr float WHEELR=165;
    // Three stages of a tall white rocket.
    void rocket(Mesh& g,Frame at,float burn,float t)const{
        Scope s(g,at);Craft c(g);Paint white_(0xf5f2ea,MATTE,.34f),ink(0x20202a,MATTE,.4f);
        c.spin({},{{0,14},{34,14},{34,150},{34,156},{34,240},{27,262},{27,352},{20,372},{20,408},{14,420},{12,440},{5,452},{4,478},{0,482}},white_,40);
        for(int i=0;i<4;i++){float a=i*tau/4;for(int k=0;k<2;k++){float y=k?200:60;g.patch(8,2,[&](float u,float v){float w=a+k*.785f+(u-.5f)*.785f;return Vertex(V{34.4f*sinf(w),y+v*50,34.4f*cosf(w)},ink,Q{});});}
            Scope f(g,Frame{}.turn(Y,a));g.patch(2,2,[&](float u,float v){return Vertex(V{33+u*26,14+v*60*(1-u*.6f),0},ink,Q{},Z);});g.patch(2,2,[&](float u,float v){return Vertex(V{33+u*26,14+v*60*(1-u*.6f),0},ink,Q{},-Z);},false,-1);c.spin({14,0,14},{{0,18},{6,18},{11,0},{0,0}},ink,16);}
        if(burn>.01f){for(int k=0;k<3;k++){float l=burn*(130+30*sinf(t*37+k))*(1-.24f*k),r=(26-7.f*k)*burn;g.tube(16,14,[&](float u){return four(V{0,12-l*u,0},r*(1.f-u)*(1+.8f*u)+.2f);},Paint(k==0?V{2.2f,.75f,.15f}:k==1?V{2.6f,1.5f,.4f}:V{2.8f,2.5f,1.7f},LAMP,.3f));}}
    }
    // Turn anything built since `from` into marble.
    static void marble(Mesh& g,size_t from,float k){if(k<=0)return;for(size_t i=from;i<g.v.size();i++){auto& v=g.v[i];float l=dot(V(v.c.xyz),V{.3f,.6f,.1f});V p=v.p.xyz;float vein=powf(fabsf(sinf(p.x*.013f+2.6f*sinf(p.y*.011f+p.z*.009f))),.22f);v.c.xyz=V{.80f,.80f,.80f}*(.62f+.38f*powf(sat(l*1.5f),.35f))*mix(.72f,1.f,vein);v.p.w=MATTE;v.n.w=.34f;v.uv=Q{};}}
};
} // namespace jf::numbers
