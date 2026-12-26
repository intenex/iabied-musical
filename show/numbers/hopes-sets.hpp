#pragma once
// No. 07's scenery in motion: what flies, rolls, falls and lights up, verse by verse, keyed to the sung words.
#include "stage.hpp"
#include "company.hpp"
#include "theatre.hpp"
#include "hopes-art.hpp"

namespace jf::numbers {
struct HopesSets {
    Score S{"hopes-and-copes"};
    HopesArt art;
    Theatre house;
    static constexpr float SKY=-1750,PLANT=-1050,LANE=-420,CLOTH_TOP=4300;
    float t0(const char* w,float from=0)const{return S.at(w,from);}

    // ---------------------------------------------------------------- the words everything hangs on
    const float
        LADIES=t0("ladies"),REASONS=t0("the reasons"),HOPES=t0("the hopes"),COPES=t0("the copes",13),
        // one: power plants
        NEED=t0("oh surely"),LIKE=t0("carriage"),HORSES=t0("horses",20),CHANCE=t0("not a chance"),MOTOR=t0("when the motorcar"),
        SENT=t0("was sent"),GLUE=t0("glue"),ROBOTS=t0("robots"),BOTHER=t0("it needn't bother"),TALLY1=30.55f,
        // two: trade
        TRADE=t0("but surely"),EXPERTS=t0("the economists"),RULE=t0("that rule"),PRINT=t0("it doesn't promise"),TAKE=t0("take your"),COUNTRY=t0("country"),
        BURN=t0("and you burn"),WATTS=t0("a hundred watts"),SPEND=t0("it could spend"),THOSE=t0("those watts"),BETTER=t0("better",50),THRIVE=t0("thrive"),
        // three: pets
        PETS=t0("then surely"),DOG=t0("dog"),WOLF=t0("wolf"),IMPROVED=t0("better dog"),MUDDY=t0("the end of"),PAWS=t0("muddy paws"),BREED=t0("better breed"),
        BEST=t0("and you're not"),STAR=t0("starsized"),
        // four: the Earth
        LEAVE=t0("then surely",60),SPACE=t0("rest of"),TINY=t0("it's pointtwo"),START=t0("starting place"),ASK=t0("go ask"),MILLION=t0("a hundred million"),
        ANTS=t0("to build"),AGREES=t0("agrees"),
        // the chorus
        SWEET=t0("oh we have"),LETTER=t0("and each is"),HUNT=t0("he isn't"),YOURE=t0("you're the"),FAVOR=t0("we would not"),NO1=t0("no",92),
        // the patter
        MORAL=t0("won't it grow"),SMART1=t0("smart is"),LOVE=t0("won't it choose"),SMART2=t0("smart is",100),LAW=t0("won't it honor"),ONLY=t0("only while"),
        FALL=t0("needs your"),LAST=t0("won't it",114),HIT=115.60f,
        // the interlude
        HATE=t0("it needn't hate"),ATOMS=t0("you're just made"),FACTORIES=t0("and the factories"),BOIL=t0("oceans"),MALICE=t0("not from malice"),HEAT=t0("just the heat"),
        // the finale and the coda
        FINALE=t0("we would not",130),AGAIN=t0("we would not",141),FALLS=145.35f,CODA=t0("but would it"),SMARTER=t0("to be replaced"),LAUGH=t0("will it laugh"),
        STARS=t0("stars",150),SOUL=t0("will it love"),COULD=t0("it could if"),STORY=t0("it won't carry"),WERE=t0("it won't know"),SO=t0("so a meaningful"),NEVER=t0("no",180);

    // ---------------------------------------------------------------- machinery
    void flown(Mesh& g,int piece,V at,float mm,float in,float out,float t,float thick=18,float yaw=0,float swing=0)const{
        // Down on two wires, landing with a bounce, and up again.
        float y=(1-enter(t,in,.45f,.12f))*3700+leave(t,out,.45f)*3900;
        if(t<in||y>3650)y=9000;
        auto& q=art.pieces[piece];
        Frame f=Frame{at+Y*(y+q.h*mm)}.turn(Y,yaw).turn(Z,swing);
        art.flat(g,piece,f*Frame{{0,-q.h*mm,0}},mm,thick);
        for(int s:{-1,1}){V p=f.at({s*q.w*mm*.3f,-q.h*mm*.14f,-thick*.5f-3});g.rod(p,p+Y*4200,2.4f,Paint(0x15120f,MATTE,.7f),5);}
    }
    // Rolled in from a side (+1 screen right) and off to a side.
    static float rolled(float x,float t,float in,float out,float from=1,float to=1){
        float a=sat((t-in)/.75f),b=sat((t-out)/.6f);
        if(t<in||b>=1)return 9000;
        return x+from*3900*powf(1-a,2.4f)+to*4200*b*b;
    }
    // Hinged along the bottom and flipped up, like a page in a pop-up book.
    void popped(Mesh& g,int piece,V at,float mm,float in,float out,float t,float thick=18,bool flip=false)const{
        float u=t<in?0:enter(t,in,.26f,.5f)-sat((t-out)/.22f);
        Frame f=Frame{u<=.001f?V{at.x,-9000,at.z}:at}.turn(X,-pi*.5f*(1-std::max(0.f,u)));
        const size_t from=g.v.size();
        if(flip)mirrored(g,piece,f,mm,thick);else art.flat(g,piece,f,mm,thick);
        // The card slides out of its slot as it starts to lift, so it is never suddenly there, flat on the boards.
        const float drawn=smooth(sat(u/.45f));
        if(u>.001f&&drawn<1){const Frame w=g.f*f;for(size_t k=from;k<g.v.size();k++){V p=w.local(V(g.v[k].p.xyz));p.y*=drawn;g.v[k].p.xyz=w.at(p);}}
    }
    void wheels(Mesh& g,int piece,V a,V b,float mm,float roll)const{
        auto& q=art.pieces[piece];
        for(V p:{a,b})art.flat(g,piece,Frame{p}.turn(Z,-roll/(q.w*.46f*mm))*Frame{{0,-q.h*.5f*mm,0}},mm,16);
    }
    // The same drawing, facing the other way.
    void mirrored(Mesh& g,int piece,Frame at,float mm,float thick)const{
        size_t v=g.v.size(),i=g.tri.size();
        art.flat(g,piece,Frame{},mm,thick);
        for(size_t k=v;k<g.v.size();k++){
            auto& q=g.v[k];V p=g.f.local(V(q.p.xyz));V n=V{dot(g.f.x,V(q.n.xyz)),dot(g.f.y,V(q.n.xyz)),dot(g.f.z,V(q.n.xyz))};
            p.x=-p.x;n.x=-n.x;q.p.xyz=g.f.at(at.at(p));q.n.xyz=g.f.normal(at.dir(n));
        }
        for(size_t k=i;k+2<g.tri.size();k+=3)std::swap(g.tri[k+1],g.tri[k+2]);
    }
    void backcloth(Mesh& g,int piece,float mm,float drop=-120,float z=SKY)const{art.flat(g,piece,Frame{{0,drop,z}},mm);}

    // ---------------------------------------------------------------- the score on its easel, downstage right
    static constexpr float BOARD_X=2080;
    void tally(Mesh& g,float t)const{
        Frame at=Frame{{BOARD_X,0,230}}.turn(Y,-.30f);Scope s(g,at);
        Paint wood(0x7a4a28,WOOD,.45f);
        for(int k:{-1,1})g.rod({k*330.f,0,60},{k*150.f,1790,-60},17,wood,10);
        g.rod({0,0,-420},{0,1640,-70},16,wood,10);g.rod({-330,884,34},{330,884,34},20,wood,10);
        Frame face=Frame{{0,900,14}}.turn(X,-.05f);
        art.flat(g,art.board,face,1.06f,22);
        float n=0;for(float f:{TALLY1+.40f,THRIVE+.45f,BEST+2.9f,AGREES+.35f})n+=smooth(sat((t-f)/.16f));
        for(int row=0;row<2;row++){
            float v=row?0:n;int k=int(v);float u=v-k;
            Scope card(g,face*Frame{{285,row?100.f:322.f,18}});
            art.flat(g,art.digits[(k+(u>0))%10],Frame{},1.02f,5);
            art.flat(g,art.digits[k%10],Frame{{0,183,4}}.turn(X,-pi*.92f*u)*Frame{{0,-183,0}},1.02f,4);
        }
    }

    // ================================================================ one: power plants
    // Two cranked cogs either side of the works.
    V axle(int right)const{return {right?-10.f:-1450.f,900,LANE-60};}
    float spin(int right,float t)const{return (right?-1:1)*pi*S.beat(t)*.5f+(right?1.f:0);}
    V crank(int right,float t)const{float a=spin(right,t);return axle(right)+V{135*cosf(a),135*sinf(a),115};}
    Frame handle(int right,float t,int hand)const{
        V o=crank(right,t)+Z*20.f;
        V d=unit(o-V{right?190.f:-1650.f,1090,-300});                 // the hand stays in line with the arm all the way round
        return fist(o,V{0,0,hand?-1.f:1.f},unit(V{d.x,d.y,-.22f}),hand);
    }
    bool closeUp(float t)const{return t>TALLY1-.005f&&t<TRADE-.15f;} // the scoreboard by itself: the painted cloth is moved behind it and the black wings are left out
    void powerPlants(Mesh& g,float t)const{
        const float aside=closeUp(t)?1750:0;
        art.flat(g,art.sky,Frame{{aside,-120,SKY}},4.75f);
        for(int s:{-1,1})art.flat(g,art.town,Frame{{s*2050.f+aside*(s<0?2.f:.45f),0,SKY+260}},1.55f+.1f*s,20);
        {
            float shake=6*sinf(tau*S.beat(t)*2);
            Frame at=Frame{{-730,0,PLANT}}.turn(Z,.0016f*shake);
            art.flat(g,art.plant,at,3.75f,40);
            for(int k=0;k<5;k++){
                float b=S.beat(t)*.5f+k*.4f,u=b-floorf(b);bool side=k&1;
                V p=at.at({(side?-70.f:-200.f)*3.75f+90*sinf(3*u+k),(side?520.f:580.f)*3.75f+u*620,-70.f-20*k});
                float grow=ss(0,.2f,u)*(1-ss(.72f,1,u))+.001f;
                art.flat(g,art.puff,Frame{p-Y*120.f*grow*(.8f+u)}.turn(Z,.4f*u),1.5f*grow*(.7f+.8f*u),10);
            }
        }
        for(int r:{0,1}){
            V o=axle(r);
            g.rod({o.x,0,o.z-60},{o.x,o.y+20,o.z-60},30,Paint(0x3a2f35,MATTE,.6f),14);
            g.rod(o-Z*60,o+Z*40,24,Paint(0xb98a3c,BRASS,.35f),16);
            Frame c=Frame{o}.turn(Z,spin(r,t));
            art.flat(g,art.cog,c*Frame{{0,-310,0}},3.1f,34);
            Scope k(g,c);
            g.rod({0,0,46},{150,0,46},15,Paint(0x3a2f35,BRASS,.4f),12);g.rod({135,0,40},{135,0,200},14,Paint(0x8a4a24,WOOD,.35f),14);
        }
        // The horse brings its carriage on from the right, until the motorcar shoves them aside.
        const float shove=MOTOR+.60f;
        float beat=S.beat(t),in=smooth(sat((t-LIKE+.85f)/1.30f)),x=3900*(1-in);
        float away=sat((t-shove)/.5f),clop=fabsf(sinf(pi*beat))*(in<1?1:.22f);
        const bool field=t>SENT-.1f,over=t>t0("and once")-.12f; // over: gone with the cut to the four of them
        {
            Frame h=Frame{{x+330-away*(2-away)*760,28*clop,LANE+170}}.turn(Z,.03f*sinf(pi*beat)*(1-in)+.16f*sinf(pi*away));
            if(field)h=Frame{{-640,118,LANE+230}}.turn(Z,.13f*bump(GLUE-.10f,GLUE+.06f,GLUE+.4f,GLUE+.9f,t));
            if(over)h.o.x=9000;
            mirrored(g,art.horse,h,2.35f,18);
            Frame c{{x+1560,150+8*clop,LANE+140}};
            if(t>shove)c=Frame{{x+1560+away*3000,150+300*sinf(pi*away),LANE+100}}.turn(Z,-.5f*away);
            if(field)c.o.y=-9000;
            mirrored(g,art.carriage,c,2.05f,24);
            wheels(g,art.wheel,c.at({-360,60,40}),c.at({390,60,40}),1.75f,-c.o.x);
        }
        {
            float go=sat((t-MOTOR-.05f)/.9f),cx=1180+3300*powf(1-go,2.2f);if(field)cx=9000;
            Frame c{{cx,150+4*sinf(t*52),LANE+240}};
            mirrored(g,art.car,c,2.1f,26);
            wheels(g,art.tyre,c.at({-500,60,44}),c.at({480,60,44}),1.75f,-cx);
        }
        const bool grass=field&&!over;
        art.flat(g,art.pasture,Frame{{-560,grass?(enter(t,SENT-.08f,.36f,.05f)-1)*500:-9000,LANE+300}},2.5f,20);
        art.flat(g,art.glue,Frame{{130,grass&&t>GLUE-.3f?(1-enter(t,GLUE-.30f,.30f,.16f))*2600:-9000,LANE+480}}.turn(Z,-.06f*beatPop(t,GLUE+.02f,1)),2.15f,60);
        // The robots land beside the cranks and take over, never missing a beat.
        for(int r:{0,1}){
            V mark{r?420.f:-1880.f,0,LANE-30};float in=ROBOTS-.42f+.12f*r;
            flown(g,art.robot,mark,2.35f,in,200,t,26);
            float y=(1-enter(t,in,.45f,.12f))*3700;if(t<in||y>3650)y=9000;
            V shoulder=mark+V{r?-230.f:230.f,1010+y,60},grab=crank(r,t);V d=grab-shoulder;
            Frame a=Frame::look(shoulder,Z,-unit(V{d.x,d.y,0}));
            if(y>300)a=Frame{shoulder}.turn(Z,pi);
            float mm=y>300?1.6f:len(V{d.x,d.y,0})/306.f*1.07f;
            art.flat(g,art.arm,a*Frame{{0,-306*mm,0}},mm,22);
        }
        flown(g,art.no,{-560,110,600},3.1f,t0("keeping you",BOTHER)+.40f,200,t,30,.02f);
    }

    // ================================================================ two: trade
    static constexpr float POSTER_X=260,LEVER_X=1190;
    static constexpr V LEVER{LEVER_X,330,560};
    // June pulls it towards herself on "those": from leaning left to just past upright.
    V leverGrip(float t)const{float a=mix(-.36f,.16f,smooth(sat((t-THOSE+.12f)/.24f)));return LEVER+600*V{sinf(a),cosf(a),0};}
    float bulb(int i,float t)const{
        float on=ss(BURN-.05f+.10f*i,BURN+.02f+.10f*i,t)*(1-ss(THOSE+.02f+.09f*i,THOSE+.10f+.09f*i,t));
        return on*(.92f+.08f*sinf(t*9+i*2));
    }
    // A man under each bulb: spread out for their own shot, then closer together beside the machine that takes their light.
    float bulbX(int i,float t)const{return t<SPEND-.11f?-1260+640.f*i:-1600+490.f*i;}
    void trade(Mesh& g,float t)const{
        backcloth(g,art.chart,5.3f);
        bool dark=t>BURN-.10f;
        float beat=S.beat(t);
        for(int k=0;k<3;k++)art.flat(g,art.wave,Frame{{(k&1?-1:1)*(120+70*sinf(pi*beat*.5f+k)),-60.f+9*sinf(pi*beat+k),-1150.f+k*330+(k==2?60:0)}},4.1f-.2f*k,18);
        // The big country reaches over and helps itself to the small one.
        float reach=smooth(sat((t-TAKE+.75f)/.62f)),pull=smooth(sat((t-COUNTRY+.05f)/1.5f));
        float ix=-1330+pull*2050,mx=1430;
        float gone=dark?9000:0;
        art.flat(g,art.mainland,Frame{{mx+gone,-40.f+6*sinf(pi*beat*.5f),-640}},2.9f,30);
        art.flat(g,art.island,Frame{{ix+gone,-30.f+10*sinf(pi*beat*.5f+1)+26*sinf(pi*pull*5)*(pull>0&&pull<1),-330}}.turn(Z,.05f*sinf(pi*pull*4)),3.0f,30);
        art.flat(g,art.hand,Frame{{(t<TAKE-.8f?9000:mix(3900.f,-420.f,reach)+pull*2050)+gone,250,-250}},2.6f,34);
        flown(g,art.rule,{POSTER_X,300,-120},2.35f,EXPERTS-.25f,TAKE-.75f,t,20);
        // A hundred watts apiece.
        for(int i=0;i<4;i++){
            V p{bulbX(i,t),dark?1960.f:6000.f,240};
            Props::bulb(g,p,3.4f*bulb(i,t),1.25f);
            art.flat(g,art.watts,Frame{p+V{150,-46,0}},.92f,8);
        }
        // The same watts, better spent.
        {
            const float k=t<SPEND-.11f?2.75f:2.2f;V at=t<SPEND-.11f?V{-160,165,-760}:V{640,360,-760};float in=BURN-.05f;
            flown(g,art.machine,at,k,in,200,t,60);
            for(int j=0;j<5;j++)for(int i=0;i<7;i++){
                float hit=THOSE+.30f+.028f*(i+3*(4-j)),on=ss(hit,hit+.06f,t);
                float chase=t>BETTER?.62f+.38f*sinf(pi*(beat*2+i+j)):1.f;
                float y=(1-enter(t,in,.45f,.12f))*3700;
                g.oval(at+V{(122+i*86-380)*k,(118+j*84)*k+y,44},{22.5f*k,22.5f*k,38},Paint(V{1.f,.70f,.32f}*(.05f+3.1f*on*chase),LAMP,.3f),18,10);
            }
        }
        {   // the lever
            float y=t>SPEND-.11f?0:-9000;Scope s(g,Frame{{0,y,0}});
            V o=LEVER,h=leverGrip(t);
            Paint iron(0x2c2a30,BRASS,.45f);
            g.patch(4,4,[&](float u,float v){return Vertex(V{o.x+(u-.5f)*210,v*360,o.z+90},Paint(0x7b2532,MATTE,.5f),Q{},Z);});
            for(int k:{-1,1})g.patch(4,4,[&](float u,float v){return Vertex(V{o.x+k*105,v*360,o.z+90-u*200},Paint(0x5b1a25,MATTE,.5f),Q{},X*float(k));},false,-float(k));
            g.patch(4,4,[&](float u,float v){return Vertex(V{o.x+(u-.5f)*210,360,o.z+90-v*200},Paint(0xc9963c,BRASS,.4f),Q{},Y);});
            g.rod(o,h,17,iron,14);g.rod(h-Z*30,h+Z*120,21,Paint(0xb23a2e,ENAMEL,.3f),16);g.oval(h+Z*124,{34,34,34},Paint(0xb23a2e,ENAMEL,.3f),18,12);
        }
    }

    // ================================================================ three: pets
    void pets(Mesh& g,float t)const{
        backcloth(g,art.parlour,5.3f);
        float beat=S.beat(t);
        art.flat(g,art.basket,Frame{{-700+(t>MUDDY-.1f&&t<BEST-.1f?9000.f:0),0,330}},2.2f,40);
        // We kept the dog and not the wolf; and then, a better dog.
        const float off=MUDDY-.12f;
        float sad=ss(IMPROVED+.5f,IMPROVED+.9f,t);
        {
            Frame d=Frame{{790,0,620}}.turn(Z,-.06f*sad);
            float u=t<DOG-.12f?0:enter(t,DOG-.12f,.26f,.5f);
            bool on=t>DOG-.12f&&t<off;
            d=d.turn(X,-pi*.5f*(1-u)).turn(Z,.03f*sinf(tau*beat)*(1-sad));
            if(!on)d.o.y=-9000;
            mirrored(g,art.dog,d,1.75f,18);
        }
        {
            float wx=rolled(1770,t,DOG+.05f,WOLF+.38f);if(t>off)wx=9000;
            mirrored(g,art.wolf,Frame{{wx,10*fabsf(sinf(pi*beat)),520}}.turn(Z,-.05f),1.95f,18);
        }
        if(t<off)flown(g,art.better,{1720,0,560},1.95f,IMPROVED-.32f,200,t,20);
        else{
            // Off with the old, on the couch with the new.
            const V at{0,0,-250};
            art.flat(g,art.couch,Frame{at},2.9f,46);
            float wiped=ss(BREED-.35f,BREED-.05f,t);
            for(int k=0;k<4;k++){
                float on=ss(PAWS+k*.17f,PAWS+.05f+k*.17f,t)*(1-wiped)+.001f;
                art.flat(g,art.paws,Frame{at+V{-760+k*440.f,300.f+130*(k&1),40.f+4*k}}.turn(Z,.25f*(k&1?1:-1)),1.05f*on,4);
            }
            float out=smooth(sat((t-BREED+.55f)/.5f));
            mirrored(g,art.dog,Frame{{-420-out*3600,560+240*sinf(pi*out)-440*out,-150}}.turn(Z,.05f*sinf(tau*beat)+.3f*out),1.75f,18);
            flown(g,art.better,{300,560,-140},1.95f,BREED-.34f,200,t,20);
        }
        // A mind the size of a star comes up behind her.
        float rise=smooth(sat((t-STAR+.35f)/1.1f));
        Frame s=Frame{{350,-1500+rise*2350,-1200}}.turn(Z,t*.10f);
        if(t<BEST)s.o.y=-9000;
        art.flat(g,art.star,s*Frame{{0,-590*3.0f,0}},3.0f,30);
        flown(g,art.no,V{OPENING<1?-400.f:-700.f,90,600},OPENING<1?2.3f:3.1f,BEST+2.85f,200,t,30,.02f); // whole on phones too
    }

    // ================================================================ four: the Earth
    static V globe(){return {-820,930,360};}
    void globeAt(Mesh& g,V o,float r,float turn)const{
        Scope s(g,Frame{o}.turn(Z,.32f).turn(Y,turn));
        art.cloth(g,art.earth,64,32,[&](float u,float v){float a=u*tau,b=v*pi;return V{r*sinf(a)*sinf(b),-r*cosf(b),r*cosf(a)*sinf(b)};});
    }
    void earth(Mesh& g,float t)const{
        backcloth(g,art.night,5.3f);
        float beat=S.beat(t);
        const float off=ASK-.13f;bool rich=t>off; // a hair before the cut (ASK-.12)
        // The planets, on strings.
        struct Hung {int piece;V at;float mm;};
        for(auto& h:{Hung{art.jupiter,{1080,1830,-900},2.1f},Hung{art.saturn,{-1750,2150,-1000},1.9f},Hung{art.mars,{150,2260,-800},1.5f},Hung{art.moon,{2050,1500,-1100},1.5f}})
            flown(g,h.piece,h.at-Y*200,h.mm,LEAVE-.6f+.05f*h.mm,200,t,16,0,.06f*sinf(t*1.3f+h.at.x));
        globeAt(g,rich?V{0,-9000,0}:globe(),330,t*.35f);
        // How little that is, and why it goes first.
        flown(g,art.pie,{650,985,-300},2.15f,TINY-.15f,START-.32f,t,24);
        flown(g,art.sign,{650,430,-180},1.75f,TINY+.28f,START-.26f,t,20);
        {
            float y=t<START-.3f?6000:(1-enter(t,START-.30f,.28f,.2f))*2600;
            art.flat(g,art.start,Frame{globe()+V{0,(rich?9000:360)+y,30}},1.75f,20);
        }
        // The richest man in the world, from behind.
        float cx=rolled(820,t,ASK-.16f,200);
        art.flat(g,art.chair,Frame{{cx,0,-150}},2.35f,60);
        art.flat(g,art.plaque,Frame{{cx,560,-60}},1.25f,16);
        flown(g,art.plea,{-900,1690,-420},1.85f,MILLION-.25f,ANTS-.1f,t,18);
        // A palace for the ants.
        const float show=t0("palace")-.22f,top=205*2.25f;
        const V base{-430,0,-250};                                    // the plinth's foot; the palace stands on it
        popped(g,art.plinth,base,2.25f,t0("little")-.30f,200,t,60);
        popped(g,art.palace,base+V{70,top-6,-10},2.0f,show,200,t,30);
        // The ants march up a plank to see it.
        const V foot{-2500,0,base.z+60},head{base.x-690,top-16,base.z+60};
        V run=head-foot;float slope=atan2f(run.y,run.x),mid=len(run);
        art.flat(g,art.plank,Frame{t>show-.1f?mix(foot,head,.5f)-Y*70-X*2300*(1-enter(t,show-.1f,.34f,.04f)):V{0,-9000,0}}.turn(Z,slope),(mid+140)/700,40);
        for(int i=0;i<7;i++){
            float in=show-.15f,go=sat((t-in)/(AGREES-in+.1f))*2420-i*235;   // millimetres along the way, one behind the other
            V p=go<mid?foot+run*(go/mid)+Y*26:V{head.x+(go-mid),top+4,0};p.z=base.z+110+6*(i&1);
            float step=tau*beat+i*1.9f;
            art.flat(g,art.ant,Frame{go<-60?V{0,-9000,0}:p+Y*12.f*fabsf(sinf(step))}.turn(Z,(go<mid?slope:0)+.07f*sinf(step)),1.75f,12);
        }
        flown(g,art.no,{820,880,240},3.2f,AGREES-.16f,200,t,30,.02f);
    }

    // ================================================================ the chorus
    void letters(Mesh& g,float t,float from,float to,int count,float wide=2300)const{
        for(int i=0;i<count;i++){
            Dice d{uint32_t(i*977+13)};d();
            float x=(d()*2-1)*wide,z=-1200+d()*1900,phase=d(),speed=760+300*d(),spin=2+3*d(),r=d()*tau;
            if(z>-340)z=-340-(z+340)*.35f;   // all of them fall behind the company: none through a hat or across a face
            float life=4600/speed,u=(t-from)/life+phase-1;int n=int(floorf(u));float f=u-n;
            float born=from+(n+1-phase)*life;
            bool on=born>=from-.01f&&born<to&&t>from;
            V p{x+190*sinf(t*1.7f+r),on?4100-f*4600:-9000,z+90*sinf(t*1.1f+r)};
            art.flat(g,art.letter,Frame{p}.turn(Y,.7f*sinf(t*spin*.6f+r)).turn(Z,.5f*sinf(t*spin*.5f+r)).turn(X,.9f*sinf(t*spin+r))*Frame{{0,-110,0}},1.05f,3);
        }
    }
    static constexpr float HEAP_X=900;
    void heap(Mesh& g,float t,float x)const{
        // The pile at the rich man's feet; he has not turned round.
        for(int i=0;i<64;i++){
            Dice d{uint32_t(i*331+7)};d();
            float a=d()*tau,r=root(d())*(1-i/80.f)*640,h=i*8.5f*(1-r/900);
            float hit=LETTER-.8f+i*.055f,fall=sat((t-hit)/.35f);
            V p{x+r*cosf(a),h+20+(1-fall*fall)*3300,-10+r*.42f*sinf(a)+120};
            if(t<hit||x>5000)p.y=-9000;
            art.flat(g,art.letter,Frame{p}.turn(Y,a).turn(X,-1.25f+.5f*d())*Frame{{0,-90,0}},1.0f,3);
        }
    }
    void chorus(Mesh& g,float t,float from,float to)const{
        backcloth(g,art.sky,4.75f);
        for(int s:{-1,1})art.flat(g,art.town,Frame{{s*2050.f,0,SKY+260}},1.55f+.1f*s,20);
        const bool close=OPENING<1&&t>YOURE-.11f&&t<FAVOR-.13f; // the phone shape of that shot is too narrow for the name of the show
        const bool above=OPENING>1&&from>120&&t>t0("favorite",FINALE)-.11f&&t<AGAIN-.15f; // and here it would leave its lower rim along the top of the picture
        if(!close)flown(g,art.title,{0,above?2500.f:1935.f,-420},3.6f,from-.1f,to,t,24);
        letters(g,t,from,to,34);
        bool finale=from>120;
        float cx=finale?9000:rolled(HEAP_X,t,LETTER-.35f,FAVOR-.35f);
        art.flat(g,art.chair,Frame{{cx,0,-260}},2.35f,60);
        heap(g,t,cx>5000?9000:cx-60);
        // Five noes, one for each.
        const float times[5]={92.70f,92.90f,93.10f,93.32f,93.52f};
        const float side=OPENING<1?1130:1500; // whole on phones too
        const V where[5]={{-side,560,620},{side,560,620},{-760,900,700},{760,900,700},{0,420,1000}};
        for(int i=0;i<5;i++){
            float hit=times[i]-.14f;
            bool on=!finale&&t>hit;
            float y=on?(1-enter(t,hit,.14f,.10f))*2200:9000;
            art.flat(g,art.no,Frame{where[i]+Y*y}.turn(Z,.10f*(i==4?0:(i&1?-1:1))),i==4?3.6f:2.5f,30);
        }
    }

    // ================================================================ the patter
    float smart(float t)const{
        float v=.10f+.34f*ss(MORAL+.5f,MORAL+2.7f,t)+.10f*beatPop(t,SMART1,1);
        v+=.38f*ss(LOVE+.2f,SMART2+.2f,t)+.12f*beatPop(t,SMART2,1);
        return v+.16f*ss(LAW,LAW+1.5f,t);
    }
    static constexpr float DIAL_X=900;
    void patter(Mesh& g,float t)const{
        backcloth(g,art.sky,4.75f);
        const bool street=t>ONLY-.12f;
        for(int k=0;k<2;k++){
            float x=(k?1:-1)*DIAL_X;
            float in=MORAL-.05f+.10f*k;
            float y=(1-enter(t,in,.45f,.12f))*3700;if(street||t<in)y=9000;
            Frame at{{x,330+y,-520}};
            art.flat(g,k?art.good:art.smart,at,3.1f,60);
            g.rod({x,0,-560},{x,y>5000?0.f:360.f,-560},60,Paint(0x3a2f35,MATTE,.5f),20);
            float v=k?.02f+.010f*sinf(t*23)*(1-ss(.0f,.4f,fmodf(S.beat(t),1.f))):smart(t);
            Frame n=at*Frame{{0,240*3.1f,42}}.turn(Z,pi*.5f-pi*std::min(1.04f,v));
            art.flat(g,art.needle,n*Frame{{0,-18*2.6f,0}},2.6f,8);
        }
        // Because it's nice.
        {
            float in=t0("love",101)-.16f;bool on=t>in&&t<SMART2-.1f;
            float s=on?enter(t,in,.30f,.3f)*(1+.05f*sinf(tau*S.beat(t))):.001f;
            art.flat(g,art.heart,Frame{{0,on?760.f:-9000.f,520}}*Frame{{0,0,0}},1.7f*s,24);
        }
        // The neighbourhood: a row of homes that goes down like dominoes, and what goes up behind it.
        for(int i=0;i<8;i++){
            float x=-2050+i*585.f,hit=FALL+.10f+i*.27f;
            float u=sat((t-hit)/.34f),lean=1.36f*u*u-.10f*sinf(sat((t-hit-.34f)/.3f)*pi)*(t>hit+.34f);
            Frame f=Frame{{x+300*sinf(lean)*.35f,street?0.f:-9000.f,-420}};
            f=f*Frame{{150*1.9f,0,0}}.turn(Z,-lean)*Frame{{-150*1.9f,0,0}};
            art.flat(g,art.house,f,1.9f+.12f*(i%3==1),30);
            float up=smooth(sat((t-hit-.25f)/.9f));
            art.flat(g,art.factory,Frame{{x+80,street&&up>0?-1900*(1-up):-9000.f,-980.f-26*(i%3)}},3.2f,20);
        }
    }

    // ================================================================ the interlude: nothing personal
    struct Works {V at;float mm,born;};
    vector<Works> works()const{
        // One, two, four, eight, sixteen.
        vector<Works> v;int n=1;
        const float when[5]={ATOMS+2.55f,FACTORIES+.15f,FACTORIES+1.05f,FACTORIES+1.95f,FACTORIES+2.85f};
        for(int k=0;k<5;k++){
            for(int i=0;i<n;i++){
                float x=n==1?-1150:((i+.5f)/n*2-1)*(2100+260*k),z=-900-150.f*k,mm=3.1f-.36f*k;
                v.push_back({{x,-20.f+26*k,z},mm,when[k]+.05f*((i*5)%n)});
            }
            n*=2;
        }
        return v;
    }
    float ember(float t)const{return ss(FACTORIES-.2f,HEAT+1.5f,t)*(1-ss(136.4f,138.1f,t));}
    void industry(Mesh& g,float t)const{
        backcloth(g,art.dusk,5.3f,-160,SKY-120);
        float hot=ss(BOIL-1.f,HEAT+.8f,t);
        for(auto& w:works()){
            float up=smooth(sat((t-w.born)/.85f));
            Frame f{{w.at.x,up>0?w.at.y-(1-up)*560*w.mm:-9000,w.at.z}};
            art.flat(g,art.factory,f,w.mm,30,V{.62f,.60f,.70f});
            for(int j=0;j<2;j++)for(int i=0;i<5;i++)g.patch(1,1,[&](float u,float v){
                return Vertex(f.at({(40+i*74+u*44-210)*w.mm,(44+j*76+v*46)*w.mm,17}),Paint(V{1.f,.42f,.12f}*(.35f+1.5f*hot)*(.8f+.2f*sinf(t*2.1f+i*1.7f+j+w.at.x)),LAMP,.4f),Q{},Z);});
            for(int c=0;c<3;c++){
                float b=t*.42f+c*.37f+w.at.x*.001f,u=b-floorf(b);
                float grow=up*ss(0,.25f,u)*(1-ss(.65f,1,u))+.001f;
                art.flat(g,art.puff,Frame{f.at({(110+c*105-210)*w.mm+60*sinf(u*4+c),515*w.mm+u*760,-20})}.turn(Z,.5f*u),1.05f*grow*(.6f+u),8,mix(V{.9f,.72f,.70f},V{.98f,.70f,.64f},hot));
            }
        }
        // The sea in front of them, colder than anything, until it isn't.
        for(int k=0;k<4;k++){
            float swell=sinf(t*(.8f+1.7f*hot)+k*1.9f);
            art.flat(g,art.wave,Frame{{(k&1?-1:1)*(160.f+120*sinf(t*.5f+k)),-150.f+30*k*0+20*swell*(1+hot),-560.f+k*170}},4.2f-.25f*k,16,mix(V{.55f,.62f,.80f},V{.95f,.55f,.45f},.55f*hot));
        }
        for(int i=0;i<26;i++){
            Dice d{uint32_t(i*619+5)};d();
            float x=(d()*2-1)*2500,z=-520+d()*430,b=t*(.24f+.12f*d())+d()*7,u=b-floorf(b),big=1.2f+1.3f*d();
            float grow=hot*ss(0,.3f,u)*(1-ss(.55f,1,u))+.001f;
            art.flat(g,art.puff,Frame{{x+130*sinf(u*3+i),120+u*1700,z}}.turn(Z,.8f*u+i),big*grow*(.6f+.8f*u),6,V{1.05f,.80f,.74f});
        }
    }
    // "You're just made of": gold rises up him from the shoes to the hat. "Atoms": he drifts apart as gold beads,
    // hat first, and the beads go to work. He is solid gold before anything comes loose.
    static constexpr float GILD=.10f,GILDED=.95f,LOOSEN=.62f; // seconds after "You're"
    void dissolve(Mesh& g,size_t v0,size_t t0_,float t)const{
        float u=(t-ATOMS-LOOSEN)/2.7f;
        Dice d{71};d();
        size_t nv=g.v.size()-v0;
        auto when=[&](V p){return .10f+.55f*sat((1560-p.y)/1560)+.006f*sinf(p.x*.11f+p.y*.07f)*sinf(p.z*.13f+p.y*.05f);};
        float rise=mix(-140.f,1760.f,smooth(sat((t-ATOMS-GILD)/(GILDED-GILD))));
        const V gold{1.f,.80f,.40f};
        for(size_t i=v0;i<g.v.size();i++){
            auto& v=g.v[i];float over=sat((rise-v.p.y+14*sinf(v.p.x*.05f+v.p.z*.04f))/34.f);
            if(over<=0)continue;
            // A thin bright line leads the gold up.
            if(over<.8f){v.c.xyz=gold*1.5f;v.p.w=LAMP;}else{v.c.xyz=gold;v.p.w=BRASS;v.n.w=.42f;}
        }
        for(size_t i=t0_;i+2<g.tri.size();i+=3){
            V c=(V(g.v[g.tri[i]].p.xyz)+V(g.v[g.tri[i+1]].p.xyz)+V(g.v[g.tri[i+2]].p.xyz))/3.f;
            if(when(c)<u)g.tri[i+1]=g.tri[i+2]=g.tri[i];
        }
        auto all=works();
        for(int k=0;k<6400;k++){
            size_t j=v0+size_t(d()*(nv-1));V p=g.v[j].p.xyz;
            float r1=d(),r2=d(),r3=d(),off=when(p)-.02f;
            float a=(u-off)/.62f-.10f*r1;
            V goal=all[0].at+V{(r2*300-150)*all[0].mm,(60+90*r3)*all[0].mm,0};
            float go=sat(a);go=go*go*(3-2*go);
            V q=mix(p,goal,go)+V{150*sinf(k*1.3f+3*go),330*go*(1-go)*4*(.4f+r2),160*sinf(k*2.1f)}*float(go*(1-go)*3);
            float size=(a>0&&a<1)?mix(5.2f,3.2f,go)*(.6f+.8f*r3)*ss(0,.03f,a):.001f;
            g.oval(a>0&&a<1?q:V{0,-9000,0},{size,size,size},Paint(V{1.f,.78f,.38f}*(.9f+1.1f*r1),LAMP,.3f),7,5);
        }
    }

    // ================================================================ the coda: after the show, one bare bulb
    static V ghost(){return {0,1500,760};}
    void ghostLight(Mesh& g,float glow)const{
        V o=ghost();Paint iron(0x1c1a1d,BRASS,.5f);
        g.rod({o.x,10,o.z},{o.x,o.y-80,o.z},11,iron,12);
        for(int i=0;i<3;i++){float a=i*tau/3+.5f;g.rod({o.x,120,o.z},{o.x+210*cosf(a),8,o.z+210*sinf(a)},10,iron,10);}
        g.tube(10,18,[&](float t){return four(o-Y*mix(84.f,44.f,t),17+2*t);},Paint(0xb98a3c,BRASS,.35f));
        g.oval(o,{45,54,45},Paint(V{1.f,.70f,.36f}*(.05f+glow),LAMP,.2f),26,18);
        for(int k=0;k<6;k++){float a=k*tau/6;g.curve({four(o+V{24*cosf(a),-58,24*sinf(a)},2.4f),four(o+V{76*cosf(a),-10,76*sinf(a)},2.4f),four(o+V{56*cosf(a),62,56*sinf(a)},2.4f),four(o+V{4*cosf(a),92,4*sinf(a)},2.4f)},iron,16,5);}
    }
    // Pinpricks all over the dark curtain. They go out again, a few at a time.
    float twinkle(int i,float t)const{
        Dice d{uint32_t(i*7411+3)};d();
        float on=STARS-.35f+1.3f*d(),out=STORY+.6f+6.6f*d();
        return ss(on,on+.5f,t)*(1-ss(out,out+.35f,t))*(.72f+.28f*sinf(t*(1.6f+2*d())+i));
    }
    void starcloth(Mesh& g,float t)const{
        for(int i=0;i<420;i++){
            Dice d{uint32_t(i*1187+29)};d();
            V p{(d()*2-1)*2500,120+3100*d(),Theatre::CURTAIN+190};
            float k=t>NEVER-.1f?0:twinkle(i,t),r=(4.2f+8.5f*powf(d(),3))*(k>.01f?1:.01f);
            g.oval(p,{r,r,r},Paint(mix(V{1.f,.92f,.74f},V{.80f,.90f,1.f},d())*(6.5f*k),LAMP,.2f),10,8);
        }
    }
};
} // namespace jf::numbers
