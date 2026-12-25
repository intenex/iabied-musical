#pragma once
// No. 16's scenery: an Art Deco drawing room in 1926, the fire that slowly takes it, and the pictures on its wall that
// open into 1921, 1912, 1986 and today. Every cue hangs on a sung word.
// Millimetres. The back wall is at z=-1700, the pictures open at z=-150, the singer stands at z=760.
#include "alarm-art.hpp"
#include "company.hpp"

namespace jf::numbers {
struct AlarmSets {
    AlarmArt art;
    Score S{"i-dont-want-to-be-alarmist"};
    float t0(const string& w,float from=0)const{return S.at(w,from);}

    // ---------------------------------------------------------------- the song's landmarks
    const float FOLKS=t0("folks"),BUT=t0("but"),TAKE=BUT+1.15f,TAKING=.36f,CHANCE=t0("there's a chance"),TEENY=t0("oh just"),HISTORY=t0("why history's"),MAESTRO=t0("maestro");
    const float MIDGLEY=t0("thomas midgley"),NOTION=t0("notion"),LEAD=t0("put a little"),HUM=t0("make the motor"),KNEW=t0("well they knew"),UNPROVEN=t0("but it wasn't"),SEE=t0("see",32),WASH=t0("so he washed"),PRESS=t0("for all the press"),SAFE=t0("it's safe"),POISONED=t0("then he got"),AGAIN=t0("for the second");
    const float CH1=t0("i don't want",40),TITANIC=t0("now the titanic's"),TRADE=t0("why trade"),SAFER=t0("we're safer"),FRIEND=t0("and a friend"),PASS=t0("you'll need"),WAIT=t0("wait and see");
    const float CH2=t0("i don't want",86),CHERNOBYL=t0("when chernobyl"),READ=t0("who read"),HIGHLY=t0("highly emotional"),GODFATHER=t0("and the godfather"),ATLEAST=t0("at least"),HONEST=t0("but his honest"),HALF=t0("more than half"),ROUNDS=t0("he rounds");
    const float TODAY=t0("today"),HACKED=t0("and hacked"),PAUSED=t0("and its makers"),SWEET=t0("well isn't");
    const float BRIDGE=t0("it's hard"),SALARY=t0("when his salary"),HARDER=t0("and harder"),DREAM=t0("and it's his"),CURE=t0("to cure"),STARS=t0("to reach"),COULD=t0("to see what"),LEARN=t0("we learn"),MORE=t0("we build"),DEAL=t0("that's the deal"),WITHAI=t0("but with ai"),NOSECOND=t0("there's no second");
    const float FINAL=t0("i don't wanna"),FREON=t0("oh and"),OZONE=t0("the stuff"),HOLE=t0("tore a hole"),BANNED=t0("took the whole"),FIX=t0("to fix"),IMAGINE=t0("imagine");
    const float SHOUT=S.time(ceilf(S.beat(IMAGINE+.55f)));                     // the band comes back in
    float bar(float n)const{return S.time(S.beat(SHOUT)+n*4);}                  // bars since the shout
    // The words of each chorus.
    float ten(float c)const{return t0("ten",c);} float twenty(float c)const{return t0("twenty",c);} float between(float c)const{return t0("between",c);}
    float whisper(float c)const{return t0("so i'll",c);} float house(float c)const{return t0("house",c);} float burning(float c)const{return t0("fire",c);} float calmest(float c)const{return t0("in the calmest",c);}

    // ---------------------------------------------------------------- where we are
    enum Where {ROOM,Y1921,Y1912,Y1986,NOW,DARK,SKYWARD};
    Where where(float t)const{
        t+=.13f;
        if(t<MIDGLEY)return ROOM;if(t<CH1)return Y1921;if(t<TITANIC)return ROOM;if(t<CH2)return Y1912;if(t<CHERNOBYL)return ROOM;
        if(t<GODFATHER)return Y1986;if(t<TODAY)return ROOM;if(t<BRIDGE)return NOW;if(t<FINAL)return DARK;if(t<OZONE)return ROOM;if(t<IMAGINE)return SKYWARD;return ROOM;
    }
    static constexpr float BACK=-1700,SIDE=3640,TOP=2750;     // the room
    static constexpr float WIDE=2150,SILL=150,LINTEL=2480,GAP=-150,FAR=-1560; // the opening of a picture, and its back cloth
    static constexpr V HEARTH{-1450,0,-1700},DIAL{-1450,2140,-1590};

    // ================================================================ the fire
    // One silk tongue: four flat colours, one inside the other, on one swaying line.
    static void tongue(Mesh& g,V o,V side,float w,float h,float t,float seed,float glow){
        static const V hue[4]={V{.80f,.085f,.030f},V{1.05f,.27f,.045f},V{1.20f,.62f,.12f},V{1.25f,1.05f,.62f}};
        static const float tall[4]={1,.80f,.57f,.33f},wide[4]={1,.74f,.50f,.27f};
        V front=cross(side,Y);
        for(int k=0;k<4;k++)g.patch(6,20,[&](float u,float v){
            float a=v*tall[k],half=v<.26f?mix(.62f,1.f,smooth(v/.26f)):powf(1-(v-.26f)/.74f,1.25f);
            float bend=h*powf(a,1.35f)*(.105f*sinf(t*2.3f+seed)+.055f*sinf(t*3.9f+seed*1.7f-a*2.4f))+w*.34f*a*sinf(tau*(a*.72f-t*.62f)+seed*2.1f);
            return Vertex(o+side*(bend+(u-.5f)*w*wide[k]*half)+Y*(h*a)+front*(k*7.f),Paint(hue[k]*glow,LAMP,.4f),Q{},front);
        });
        // A lick that breaks off the tip and goes out.
        float p=t*.62f+seed*.37f;p-=floorf(p);float size=sinf(pi*std::min(1.f,p*1.15f))*(1-p);
        V c=o+Y*(h*(.86f+.62f*p))+side*(h*.105f*sinf(t*2.3f+seed)+w*.30f*sinf(tau*p*.8f+seed));
        g.patch(6,10,[&](float u,float v){float half=sinf(pi*powf(v,.72f));return Vertex(c+side*((u-.5f)*w*.42f*size*half+w*.10f*size*sinf(v*3))+Y*(v*w*.95f*size)+front*9,Paint(hue[1]*glow,LAMP,.4f),Q{},front);});
    }
    struct Site {V at;float w,h;int n;float from,full,out;float yaw=0;float low=1;};  // lit at `from`, whole `full` seconds later, put out at `out`; low: how big it is until `full`
    float strength(const Site& f,float t)const{
        if(t<f.from||t>f.out+.75f)return 0;
        return smooth(sat((t-f.from)/f.full))*(1-smooth(sat((t-f.out)/.75f)));
    }
    void blaze(Mesh& g,const Site& f,float t,int id)const{
        float s=strength(f,t);if(s<=.002f)return;
        Frame q=Frame{f.at}.turn(Y,f.yaw);float each=f.w/f.n;
        for(int i=0;i<f.n;i++){
            float u=f.n>1?i/float(f.n-1)*2-1:0,seed=id*3.7f+i*1.9f,r=.5f+.5f*sinf(seed*12.9f);
            float tall=(.58f+.42f*cosf(u*1.25f))*(.74f+.34f*r)*(1+.07f*sinf(t*6.1f+seed)+.05f*sinf(t*9.7f+seed*2));
            tongue(g,q.at({u*(f.w-each)*.5f*(.35f+.65f*s),0,(i&1)*-46.f}),q.x,each*2.0f*(.45f+.55f*s),f.h*tall*powf(s,.8f),t*(.92f+.16f*r),seed,1);
        }
        for(int i=0;i<f.n*2;i++){
            float seed=id*5.1f+i*2.33f,p=t*(.23f+.10f*(.5f+.5f*sinf(seed*7)))+seed;p-=floorf(p);
            V o=q.at({(sinf(seed*9)*.5f)*f.w+70*sinf(p*6+seed),f.h*(.3f+1.5f*p),40+30*sinf(seed)});float r=7.5f*(1-p)*s;
            g.oval(o,{r,r*1.5f,r},Paint(V{1.4f,.62f,.16f}*(1.1f*(1-p)),LAMP,.4f),6,4);
        }
    }
    // Where it has got to. Chorus by chorus: the grate, the curtain, the mantelpiece and the pictures, everything.
    vector<Site> fires;
    float SPARK=0;
    void lay(){
        const float h1=house(CH1)-.1f,h2=house(CH2)-.1f;SPARK=TEENY+1.0f;
        fires={
            {HEARTH+V{0,110,130},560,430,5,-10,.1f,bar(6.4f)},                                       // 0 the grate, where a fire belongs
            {{-2350,40,-1500},300,240,3,SPARK,1.6f,CH1},                                             // 1 a spark on the curtain's hem
            {{-2350,40,-1500},420,760,4,CH1-.3f,2.f,h1-.2f},                                         // 2 behind him, before he mentions it
            {{-2360,40,-1480},620,1750,5,h1-.4f,1.4f,bar(3.42f)},                                    // 3 the curtain
            {{-3270,40,-1480},560,1500,5,h1+4,3.f,bar(3.55f)},                                       // 4 the other curtain
            {HEARTH+V{-420,1235,190},560,620,4,CH2-9,4.f,bar(3.9f)},                                 // 5 the mantelpiece
            {HEARTH+V{420,1235,190},520,560,4,CH2-3,4.f,bar(4.1f)},                                  // 6
            {{250,2250,-1610},640,520,5,h2-.3f,1.6f,bar(4.6f)},                                      // 7 the first picture
            {{1080,2250,-1610},640,470,5,h2+2,2.f,bar(4.8f)},                                        // 8 the second
            {{3130,0,-1340},560,1500,5,h2+.6f,2.2f,bar(4.54f)},                                       // 9 the palm
            {{-520,0,-1600},900,1500,6,FINAL-2,1.5f,bar(5.4f)},                                      // 10 the floor along the wall
            {{620,0,-1600},1000,1350,6,FINAL-2,1.5f,bar(5.2f)},                                      // 11
            {{1910,2250,-1610},640,620,5,FINAL-2,1.5f,bar(5.0f)},                                    // 12 the third
            {{2740,2250,-1610},640,620,5,FINAL-2,1.5f,bar(5.1f)},                                    // 13 the fourth
            {{2620,1290,-1000},900,700,6,FINAL+7,2.f,bar(4.42f),-.42f},                               // 14 the pianola, still playing
            {{-900,2860,-1500},1500,640,7,FINAL+3,3.f,bar(5.6f)},                                    // 15 the cornice
            {{1500,2860,-1500},1700,620,8,FINAL+5,3.f,bar(5.8f)},                                    // 16
        };
    }
    // How burnt a place is: soot climbs above a fire and stays.
    float soot(V p,float t)const{
        float s=0;
        for(auto& f:fires){
            if(t<f.from)continue;
            float k=smooth(sat((t-f.from)/(f.full+2.5f))),dx=(p.x-f.at.x)/(f.w*.62f),up=(p.y-f.at.y)/(f.h*1.9f);
            s=std::max(s,k*expf(-dx*dx)*(up<0?expf(up*6):sat(1.15f-up)));
        }
        return sat(s);
    }
    float inferno(float t)const{ // how much of the light in the room is firelight, 0 to 1
        float a=0;for(size_t i=1;i<fires.size();i++)a+=strength(fires[i],t)*fires[i].h*(.4f+fires[i].w*.0007f);return sat(a/9000);
    }
    // The other lights flicker and sink as the fire grows.
    float power(float t)const{float k=1-.62f*smooth(inferno(t));return k*(1-.16f*inferno(t)*(.5f+.5f*sinf(t*11)*sinf(t*4.3f)));}

    template<class F,class W> void painted(Mesh& g,int which,int nu,int nv,F shape,W wash)const{
        const auto& q=art.pieces[which];
        g.patch(nu,nv,[&](float u,float v){V p=shape(u,v);return Vertex(p,Paint(wash(p),PRINT,.55f),art.uv(q,P{1.5f+u*(q.w-3),1.5f+v*(q.h-3)}));});
    }

    // ================================================================ the room
    const Paint black{0x1a181d,ENAMEL,.26f},gilt{0xd0a148,BRASS,.30f};
    void floor(Mesh& g)const{
        size_t from=g.v.size();
        art.cloth(g,art.floor,30,24,[&](float u,float v){return V{(u-.5f)*7400,0,1500-v*4900};});
        for(size_t i=from;i<g.v.size();i++)g.v[i].n.w=.20f; // waxed
    }
    // The portal: gold sunrise above, black steps below. It is what fills a phone's tall frame.
    void portal(Mesh& g)const{
        Craft c(g);
        painted(g,art.header,20,12,[&](float u,float v){return V{(u-.5f)*9600,3930+v*4600,1500};},[](V){return V{1,1,1};});
        for(int s:{-1,1})for(int k=0;k<4;k++){float x=SIDE+60+k*230;c.box({s*(x+115),1965,1500.f+30*k},{230,3930,60},6,k&1?gilt:black);}
        for(int k=0;k<7;k++){float y=-k*190.f,z=1500+k*120.f;
            g.patch(20,2,[&](float u,float v){return Vertex(V{(u-.5f)*11000,y-1,z+v*130},Paint(0x1c1a20,ENAMEL,.24f),Q{},Y);},false,-1);
            g.patch(20,2,[&](float u,float v){return Vertex(V{(u-.5f)*11000,y-190*(1-v),z},Paint(0x131217,ENAMEL,.30f),Q{},Z);});
            g.rod({-5500,y-3,z+4},{5500,y-3,z+4},7,gilt,8);
        }
        g.patch(4,4,[&](float u,float v){return Vertex(V{(u-.5f)*12000,-1330-v*4000,2340},Paint(0x0b0a0d,MATTE,.8f),Q{},Z);},false,-1);
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*12000,-8-v*1500,1492},Paint(V{0,0,0},LAMP,.8f),Q{},Z);}); // black behind the steps: nothing that hangs below the stage shows between them
    }
    // Lacquer panels, brass pilasters, a black dado, a stepped cornice and a cove of fans. gap: leave the middle open.
    void wall(Mesh& g,float t,float z,float gap=0)const{
        Craft c(g);const bool open=gap>0;
        auto tone=[&](V p){return open?V{.86f,.86f,.86f}:mix(V{1,1,1},V{.10f,.085f,.08f},.94f*soot(p,t));};
        auto panel=[&](V o,V side){painted(g,art.panel,8,16,[&](float u,float v){return o+side*((u-.5f)*1010)+Y*(405+v*2345);},tone);};
        auto post=[&](V o,V side){V n=cross(side,Y);
            g.patch(18,8,[&](float u,float v){V p=o+side*((u-.5f)*66)+Y*(60+v*2690)+n*(12+7*fabsf(sinf(u*pi*4)));return Vertex(p,Paint(rgb(0xd0a148)*tone(p),BRASS,.30f),Q{});});};
        auto foot=[&](V a,V b){V n=cross(unit(b-a),Y);g.patch(16,6,[&](float u,float v){V p=mix(a,b,u)+Y*(v*405)+n*6;return Vertex(p,Paint(rgb(0x1a181d)*mix(1.f,.5f,open?0:soot(p,t)),ENAMEL,.26f),Q{},n);});
            for(float y:{70.f,392.f,408.f})g.rod(a+Y*y+n*9,b+Y*y+n*9,y<100?5:7,gilt,8);};
        if(!open){
            for(int i=-3;i<=3;i++){panel(V{i*1040.f,0,z},X);if(i<3)post(V{i*1040.f+520,0,z},X);}
            foot(V{-SIDE,0,z},V{SIDE,0,z});
            for(int s:{-1,1}){V side=Z*float(s);for(int k=0;k<3;k++){panel(V{s*SIDE,0,z+540+k*1040.f},side);post(V{s*SIDE,0,z+20+k*1040.f},side);}foot(V{s*SIDE,0,s<0?z+3200:z},V{s*SIDE,0,s<0?z:z+3200});}
        }else for(int s:{-1,1}){
            float w=(SIDE+400-gap)/2;for(int k=0;k<2;k++)painted(g,art.panel,8,16,[&](float u,float v){return V{s*(gap+(k+.5f)*w)+(u-.5f)*(w-34),405+v*2345,z};},tone);
            post(V{s*(gap+w),0,z},X);post(V{s*(gap+10),0,z},X);foot(V{s<0?-SIDE-400:gap,0,z},V{s<0?-gap:SIDE+400,0,z});
        }
        // The cornice steps out three times; the cove above it is lit from behind.
        for(int k=0;k<3;k++){float y=TOP+k*62.f;Paint p=k==1?gilt:black;
            if(!open){c.box({0,y+31,z+30+k*34.f},{SIDE*2,62,60+k*68.f},5,p);for(int s:{-1,1})c.box({s*(SIDE-30-k*34.f),y+31,z+1600},{60+k*68.f,62,3200},5,p);}
            else c.box({0,y+31,z+30+k*34.f},{SIDE*2+800,62,60+k*68.f},5,p);}
        const float glow=.72f+.42f*power(t);
        for(int k=0;k<2;k++)painted(g,art.cove,30,12,[&](float u,float v){float a=v*pi*.5f;return V{(k-1+u)*SIDE*1.12f,TOP+186+820*sinf(a),z+110+620*(1-cosf(a))};},[&](V p){return V{1.f,.94f,.82f}*glow*(open?1:1-.75f*soot(p-Y*200,t));});
        if(!open){
            for(int k=0;k<3;k++)g.patch(12,8,[&](float u,float v){return Vertex(V{(u-.5f)*SIDE*2.2f,3760+k*46.f,z+720+k*330+v*2600},Paint(rgb(k&1?0xd9b86a:0xefe2c4)*glow*.8f,MATTE,.7f),Q{},-Y);});
        }
    }
    // The grate, in black marble and brass, with a peacock's tail of a fire screen that somebody has moved aside.
    void fireplace(Mesh& g,float t)const{
        Scope at(g,Frame{HEARTH});Craft c(g);
        Paint marble(0x1b1920,GLAZE,.22f),iron(0x141216,MATTE,.7f);
        c.box({0,25,230},{1700,50,520},8,marble);
        for(int s:{-1,1}){c.box({s*640.f,600,130},{300,1100,260},10,marble);for(int k=0;k<3;k++)c.box({s*(500.f+k*40),590-k*36.f,262+k*8.f},{16,1080-k*72.f,14},4,gilt);}
        c.box({0,1025,130},{1580,250,270},10,marble);
        for(int k=0;k<3;k++)c.box({0,912+k*34.f,272},{980+k*80.f,12,14},4,gilt);
        c.box({0,1190,170},{1800,70,380},12,marble);c.box({0,1150,176},{1700,16,350},4,gilt);
        g.patch(4,4,[&](float u,float v){return Vertex(V{(u-.5f)*1000,50+v*860,8},iron,Q{},Z);});
        for(int s:{-1,1})g.patch(2,4,[&](float u,float v){return Vertex(V{s*492.f,50+v*860,8+u*250},iron,Q{},X*float(-s));},false,float(s));
        for(int i=0;i<3;i++)g.rod({-240.f+i*30,95+i*46.f,90+i*34.f},{250.f-i*20,105+i*40.f,130-i*20.f},36,Paint(0x3a2218,WOOD,.7f),14);
        for(int i=-3;i<=3;i++)g.rod({i*82.f,50,240},{i*82.f,190,240},8,gilt,8);g.rod({-290,186,240},{290,186,240},9,gilt,8);
        art.flat(g,art.screen,Frame{{-900,6,560}}.turn(Y,.62f),1.25f,14);
        // two candlesticks
        for(int s:{-1,1}){V o{s*760.f,1225,190};c.spin(o,{{0,0},{58,0},{58,14},{20,26},{13,120},{30,132},{30,146},{0,150}},gilt,24);g.rod(o+Y*146,o+Y*300,14,Paint(0xf4ead2,MATTE,.5f),12);
            float on=.4f+.6f*power(t);g.oval(o+Y*(330+3*sinf(t*5+s)),{9,26,9},Paint(V{1.7f,1.0f,.35f}*on,LAMP,.4f),10,8);}
    }
    // The dial over the mantelpiece: what is said aloud, and what is meant.
    float aloud(float t)const{
        float p=0;auto to=[&](float at,float v,float d=.45f){if(t>at)p=mix(p,v,enter(t,at,d,.35f));};
        for(float c:{CH1,CH2,FINAL}){to(c-.2f,c==CH1?0.f:2.f);to(ten(c)-.10f,10);to(twenty(c)-.10f,20);to(between(c)-.15f,15);to(whisper(c)-.2f,2,1.2f);}
        to(GODFATHER-.2f,0);to(t0("ten percent",ATLEAST)-.10f,10);to(ROUNDS-2.2f,34,1.1f);
        if(t>ROUNDS-.15f){float u=sat((t-ROUNDS+.15f)/2.1f);p=mix(34.f,10.f,smooth(u)+.05f*sinf(u*pi*6)*(1-u));}
        if(t>TODAY)for(float c:{FINAL}){if(t>c-.2f)p=2;to(ten(c)-.10f,10);to(twenty(c)-.10f,20);to(between(c)-.15f,15);to(whisper(c)-.2f,2,1.2f);}
        to(bar(6.9f),55,.9f);
        return p;
    }
    float meant(float t)const{return mix(aloud(t),55.f,enter(t,HALF-.12f,.7f,.30f));} // it swings out from behind the needle that says it aloud
    static float bearing(float p){return (-120+2.4f*p)*deg;}
    void needle(Mesh& g,float p,float length,V hue,int tag,float z,float lift=0)const{ // lift: the sign moves out by so many of its own heights
        float a=bearing(p);V d{sinf(a),cosf(a),0},n{d.y,-d.x,0};Scope s(g,Frame{DIAL+Z*z});
        for(int f:{1,-1})g.patch(2,8,[&](float u,float v){float w=mix(26.f,7.f,v);return Vertex(d*mix(-90.f,length,v)+n*((u-.5f)*2*w*f)+Z*(5.f*f),Paint(hue,MATTE,.4f),Q{},Z*float(f));},false,1);
        g.oval({0,0,0},{44,44,16},Paint(0xd0a148,BRASS,.3f),24,10);
        const auto& q=art.pieces[tag];const float mm=.80f;
        art.flat(g,tag,Frame{d*(length+(fabsf(d.x)*q.w*.5f+fabsf(d.y)*q.h*.5f)*mm-8)+Y*(q.h*mm*(1.06f*lift-.5f))+Z*(58+90*lift)},mm,10); // clear of the curtain's folds, and of the cornice when it climbs
    }
    void dial(Mesh& g,float t)const{
        {   Scope s(g,Frame{DIAL});const float R=470;
            for(int i=0;i<48;i++){float a=i*tau/48,far=i%4==0?690:i%2?560:620,w=.032f;V d{sinf(a),cosf(a),0},n{d.y,-d.x,0};
                g.patch(2,2,[&](float u,float v){return Vertex(d*mix(R-20,far,v)+n*((u-.5f)*2*mix(R*w,far*w*.45f,v))+Z*(-34+(i%4==0?8.f:0.f)-10*fabsf(u-.5f)),Paint(rgb(0xd0a148),BRASS,.32f),Q{});});}
            art.flat(g,art.dial,Frame{{0,-R,-14}},R/500,24);
            g.tube(96,10,[&](float u){float a=u*tau;return four(V{(R+4)*sinf(a),(R+4)*cosf(a),4},17);},gilt);
        }
        if(t>HALF-.12f)needle(g,meant(t),540,rgb(0xc0281f),art.tagReally,34);
        needle(g,aloud(t),540,rgb(0x17151a),art.tagAloud,58,t>bar(6)?1-smooth(sat((fabsf(meant(t)-aloud(t))-7)/12)):0); // at the end they agree: one sign sits on the other
    }
    // The rope the three of them haul on to bring the spoken number down.
    V needleTip(float t)const{float a=bearing(aloud(t));return DIAL+V{sinf(a)*470,cosf(a)*470,70};}

    void windows(Mesh& g,float t)const{
        Craft c(g);const float x=-2810;
        art.shine(g,art.window_,Frame{{x,330,BACK+12}},1.62f,.62f);
        for(int s:{-1,1})c.box({x+s*480,1370,BACK+30},{46,2140,60},6,black);for(float y:{300.f,2430.f})c.box({x,y,BACK+30},{1010,60,y<400?150.f:60.f},6,black);
        // a pelmet in three steps
        for(int k=0;k<3;k++)c.box({x,2560-k*50.f,BACK+170-k*22.f},{1480-k*90.f,50,250-k*40.f},6,k==1?gilt:Paint(0xb8452f,VELVET,.7f));
        // Two silk drapes. The hem burns away upwards.
        for(int s:{-1,1}){
            const Site& f=fires[s>0?3:4];const float gone=smooth(sat((t-f.from-1.2f)/(s>0?16.f:22.f)));
            const float hem=26+1500*gone*(t>FINAL-3?1.12f:1),x0=x+s*(s>0?450.f:460.f);
            g.patch(64,36,[&](float u,float v){
                float ragged=gone>0?70*sinf(u*19+2)+46*sinf(u*37):0,y=mix(hem+ragged*sat(gone*6),2440.f,v);
                float tie=1-.30f*bell((y-900)/420),ph=u*tau*5.5f;
                V p{x0+(u-.5f)*430*tie+s*36*(1-tie),y,BACK+150+30*sinf(ph)+10*sinf(ph*2.1f+1)};
                float valley=.62f+.38f*sinf(ph),edge=gone>0?expf(-(y-hem-ragged)/70):0;
                V k=rgb(0xd0583c)*valley*mix(1.f,.45f,soot(p,t));k=mix(k,V{1.5f,.42f,.06f},sat(edge));
                return Vertex(p,Paint(k,edge>.35f?LAMP:VELVET,.6f),Q{u*430,y,2,0});
            },false,-1);
            if(gone<.45f)g.tube(20,8,[&](float u){float a=u*tau;return four(V{x0+s*36*.3f+168*cosf(a),900+16*sinf(a*2),BACK+150+64*sinf(a)},13);},gilt);
        }
    }
    // Four pictures in gilt frames, each with its lamp. They come down one by one in the last chorus.
    static constexpr V HANG[4]={{250,1790,-1655},{1080,1790,-1655},{1910,1790,-1655},{2740,1790,-1655}};
    float falls(int i)const{const float c=FINAL;const float at[4]={t0("no",c),t0("no",c+5),between(c),t0("no",c+15)};return at[i];}
    void gallery(Mesh& g,float t)const{
        const float mm=1.08f,W=600*mm*.5f,H=440*mm;
        for(int i=0;i<4;i++){
            float d=t-falls(i),drop=d>0?std::min(1.f,d/.55f):0;Frame f=Frame{HANG[i]};
            if(d>0){float sw=.55f*sinf(std::min(d,.35f)/.35f*pi*.5f)*(i&1?-1:1);f=Frame{V{HANG[i].x,HANG[i].y-1760*drop*drop,HANG[i].z+90*drop}}.turn(Z,sw*(drop<1?1:1.3f)).turn(X,drop<1?0:-.20f);}
            Scope s(g,f);Craft c(g);
            art.flat(g,art.mini[i],Frame{},mm,10);
            for(int k:{0,1}){float o=k?44.f:16.f,w=k?30.f:26.f,z=k?22.f:14.f;Paint p=k?gilt:Paint(0x8a6424,BRASS,.4f);
                for(int e:{-1,1}){c.box({e*(W+o),H*.5f,z},{w,H+2*o+w,30.f+k*14},6,p);c.box({0,H*.5f+e*(H*.5f+o),z},{2*(W+o)+w,w,30.f+k*14},6,p);}}
            art.flat(g,art.smallPlate[i],Frame{{0,-128,30}},.78f,8);
            // the picture lamp
            if(d<=0){g.curve({Q{0,H+60,0,7},Q{0,H+150,30,7},Q{0,H+170,120,7}},gilt,16,8);g.tube(20,14,[&](float u){return four(V{(u-.5f)*300,H+162,128},26*root(sat(sinf(pi*sat(u*.96f+.02f))*6)));},gilt);
                for(int k=-3;k<=3;k++)g.oval({k*38.f,H+142,132},{17,9,11},Paint(V{1.7f,1.25f,.72f}*power(t),LAMP,.4f),10,6);}
        }
    }
    // A pianola: nobody is playing it, and it never stops.
    static constexpr V PIANOLA{2620,0,-1010};
    void pianola(Mesh& g,float t)const{
        Scope at(g,Frame{PIANOLA}.turn(Y,-.42f));Craft c(g);
        const float on=ss(MAESTRO+.2f,MAESTRO+.5f,t),beat=S.beat(t);
        c.box({0,640,0},{1500,1240,430},22,black);c.box({0,1268,6},{1560,40,470},12,black);c.box({0,1246,10},{1530,10,452},3,gilt);
        c.box({0,300,226},{1360,440,20},8,black);
        for(int s:{-1,1}){for(int k=0;k<3;k++)c.box({s*(640.f-k*34),900,222},{10,520-k*90.f,10},3,gilt);c.box({s*700.f,350,330},{90,700,240},14,black);}
        // The stepped sunrise on its front, and the paper roll going by behind a little window.
        for(int i=-6;i<=6;i++){float a=i*.22f;g.rod({200*sinf(a),770+0*a,224},{470*sinf(a),770+430*cosf(a),224},5,gilt,6);}
        c.box({0,960,226},{430,330,26},8,gilt);
        g.patch(4,4,[&](float u,float v){return Vertex(V{(u-.5f)*380,815+v*290,241},Paint(0xf2e6c8,PAPER,.7f),Q{u*380,v*290,0,0},Z);});
        for(int i=0;i<34;i++){float r=.5f+.5f*sinf(i*12.99f),y=i/34.f-on*(beat*.12f);y-=floorf(y);float h=9+16*(.5f+.5f*sinf(i*7.7f));if(y*290+h>286)h=std::max(1.f,286-y*290);
            g.patch(1,1,[&](float u,float v){return Vertex(V{-170+340*r+(u-.5f)*9,817+y*290*.98f+v*h,243},Paint(0x1a1512,MATTE,.9f),Q{},Z);});}
        for(float y:{812.f,1108.f})g.rod({-205,y,250},{205,y,250},16,Paint(0x5a3420,WOOD,.4f),14);
        // The keyboard, going up and down by itself.
        c.box({0,690,330},{1400,60,250},12,black);
        for(int i=0;i<40;i++){float b=beat*2+i*.0f;int k=int(floorf(b));float u=b-k;auto down=[&](int n){float r=.5f+.5f*sinf((i*3+n*17)*4.13f);return r>.80f?1.f:0.f;};
            float press=on*(down(k)*(1-ss(.55f,.9f,u))*ss(0,.12f,u));V o{(i-19.5f)*32.f,732-15*press,366};
            c.box(o,{29.5f,22,172},3,Paint(0xf6eddb,MATTE,.3f));
            if((i%7!=2)&&(i%7!=6))c.box(o+V{16,20-0*press,-34},{17,26,104},4,Paint(0x17151a,ENAMEL,.25f));}
        for(int s:{-1,1})g.curve({Q{s*560.f,1090,226,7},Q{s*560.f,1060,310,7},Q{s*560.f,1100,330,9}},gilt,14,8);
        for(int s:{-1,1}){V o{s*560.f,1102,330};const float wax=1-.86f*smooth(sat((t-SHOUT-.2f)/1.6f));g.rod(o,o+Y*(120*wax),13+9*(1-wax),Paint(0xf4ead2,MATTE,.5f),12);g.oval(o+Y*(120*wax+30*wax+3*sinf(t*6+s)),{8*wax,24*wax,8*wax},Paint(V{1.7f,1.f,.35f}*(.4f+.6f*power(t)),LAMP,.4f),10,8);}
    }
    // Tiers of frosted glass.
    void chandelier(Mesh& g,float t)const{
        float swing=.05f*inferno(t)*sinf(t*1.6f);Scope at(g,Frame{{0,3760,-520}}.turn(Z,swing));
        g.rod({0,-80,0},{0,60,0},16,gilt,12);const float on=power(t)*(t<.5f?1:1);
        for(int k=0;k<4;k++){float r=430-k*112.f,y=-130-k*92.f,h=82;
            g.patch(64,3,[&](float u,float v){float a=u*tau,rib=.80f+.20f*cosf(a*32);return Vertex(V{r*sinf(a),y-h*(1-v),r*cosf(a)},Paint(V{1.35f,1.02f,.62f}*(.10f+1.0f*on)*rib,LAMP,.4f),Q{});},true);
            g.patch(40,2,[&](float u,float v){float a=u*tau;return Vertex(V{r*v*sinf(a),y-h,r*v*cosf(a)},Paint(V{1.25f,.95f,.60f}*(.10f+.85f*on),LAMP,.4f),Q{},-Y);},true);
            for(float e:{0.f,-h})g.tube(56,8,[&](float u){float a=u*tau;return four(V{(r+3)*sinf(a),y+e,(r+3)*cosf(a)},8);},gilt);}
        g.oval({0,-545,0},{26,40,26},gilt,16,12);
    }
    void standards(Mesh& g,float t)const{ // two tall lamps with fan shades
        for(int s:{-1,1}){Scope at(g,Frame{{s*3330.f,0,-240}}.turn(Y,-s*.7f));Craft c(g);c.cylinder({0,16,0},150,32,black,32,4);g.rod({0,30,0},{0,1660,0},14,gilt,12);
            const float on=power(t);
            for(int i=0;i<9;i++){float a=mix(-1.15f,1.15f,i/8.f),b=mix(-1.15f,1.15f,(i+1)/8.f);if(i==8)break;
                g.patch(3,8,[&](float u,float v){float q=mix(a,b,u),r=mix(60.f,430.f+26*sinf(pi*u),v);return Vertex(V{r*sinf(q),1600+r*cosf(q),22*sinf(pi*u)+30*(1-v)},Paint(V{1.25f,.88f,.48f}*(.08f+1.0f*on)*(.72f+.28f*sinf(pi*u))*(1.1f-.35f*v),LAMP,.4f),Q{},Z);});
                g.rod({60*sinf(a),1600+60*cosf(a),34},{430*sinf(a),1600+430*cosf(a),6},5,gilt,6);}
            g.oval({0,1620,30},{70,60,34},gilt,20,12);}
    }
    // A carbon microphone hung on springs in a ring.
    static constexpr V MIC{-255,0,985};
    void microphone(Mesh& g)const{
        Scope at(g,Frame{MIC}.turn(Y,.12f));Craft c(g);
        c.cylinder({0,14,0},150,28,black,40,5);c.cylinder({0,34,0},110,14,gilt,40,4);g.rod({0,40,0},{0,980,0},12,gilt,14);
        Scope head(g,Frame{{0,1082,0}});
        g.tube(48,10,[&](float u){float a=u*tau;return four(V{100*sinf(a),100*cosf(a),0},9);},gilt);
        for(int f:{-1,1})c.box({0,0,f*1.f},{2,2,2},.5f,gilt);
        g.patch(40,8,[&](float u,float v){float a=u*tau,r=v<.5f?52*v*2:52.f,z=v<.5f?19.f:mix(19.f,-19.f,v*2-1);return Vertex(V{r*sinf(a),r*cosf(a),z},Paint(0x2a2830,STEEL,.34f),Q{});},true,-1);
        g.patch(40,3,[&](float u,float v){float a=u*tau;return Vertex(V{52*v*sinf(a),52*v*cosf(a),-19},Paint(0x2a2830,STEEL,.34f),Q{},-Z);},true);
        for(int k=0;k<4;k++){float a=k*pi/2+pi/4;for(int i=0;i<6;i++){float r=57+i*7.4f;g.tube(12,5,[&](float u){float b=u*tau;V d{sinf(a),cosf(a),0},n{cosf(a),-sinf(a),0};return four(d*r+n*(6*sinf(b))+Z*(6*cosf(b)),1.6f);},gilt);}}
        for(int k=0;k<2;k++)g.tube(40,6,[&](float u){float a=u*tau,r=24.f+k*18;return four(V{r*sinf(a),r*cosf(a),20.5f},1.8f);},gilt);
    }
    void palm(Mesh& g,float t)const{
        Craft c(g);V o{3130,0,-1390};c.spin(o,{{0,0},{150,0},{190,60},{210,330},{228,340},{228,370},{196,372},{190,330},{0,320}},black,40);
        for(float y:{70.f,300.f})g.tube(40,8,[&](float u){float a=u*tau;return four(o+V{(y<100?194.f:209.f)*sinf(a),y,(y<100?194.f:209.f)*cosf(a)},6);},gilt);
        float s=soot(o+Y*900,t);art.flat(g,art.palm,Frame{o+V{0,300,0}}.turn(Z,.012f*sinf(t*.8f)),1.75f*(1-.10f*s),12,mix(V{1,1,1},V{.16f,.12f,.10f},s*.9f));
    }
    void room(Mesh& g,float t)const{floor(g);wall(g,t,BACK);}
    void furniture(Mesh& g,float t)const{fireplace(g,t);dial(g,t);windows(g,t);gallery(g,t);chandelier(g,t);standards(g,t);palm(g,t);}

    // ================================================================ a picture big enough to walk into
    void frame(Mesh& g,int which,float t)const{
        wall(g,t,GAP,WIDE+186);
        // the gilt: a wave, a hollow and a bead
        auto rail=[&](V a,V b,V out){g.patch(24,18,[&](float u,float v){float d=v*186;V along=unit(b-a);V p=mix(a-along*d,b+along*d,u)+out*d;float z=46*sinf(pi*sat(v*1.7f))-10+52*powf(sat((v-.45f)/.55f),1.5f)*(v<.94f?1:.6f);return Vertex(p+Z*(GAP+z+12),Paint(rgb(0xd0a148),BRASS,.33f),Q{});},false,-1);};
        rail(V{-WIDE,LINTEL,0},V{WIDE,LINTEL,0},Y);rail(V{WIDE,SILL,0},V{-WIDE,SILL,0},-Y);rail(V{WIDE,LINTEL,0},V{WIDE,SILL,0},X);rail(V{-WIDE,SILL,0},V{-WIDE,LINTEL,0},-X);
        for(int i=0;i<58;i++){float x=mix(-WIDE,WIDE,(i+.5f)/58);for(float y:{LINTEL+76,SILL-76})g.oval({x,y,GAP+28},{24,18,16},gilt,10,6);}
        for(int i=0;i<30;i++){float y=mix(SILL,LINTEL,(i+.5f)/30);for(int s:{-1,1})g.oval({s*(WIDE+76),y,GAP+28},{18,24,16},gilt,10,6);}
        for(int s:{-1,1})for(int e:{0,1}){Scope k(g,Frame{{s*(WIDE+92),e?LINTEL+92:SILL-60,GAP+60}}.turn(Z,(e?1:-1)*-s*pi/4));for(int j=0;j<7;j++){float a=(j-3)*.30f;g.oval({120*sinf(a),120*cosf(a)-60,0},{26,86,16},gilt,12,8);}g.oval({0,-70,14},{40,40,24},gilt,16,10);}
        art.flat(g,art.plate[which],Frame{{0,LINTEL+12,GAP+74}},1.38f,26);
        // inside: a pleated drape down each side, in a deep tone of the picture. Plain black there read as a hole in the set.
        Paint dark(0x0d0c10,MATTE,.9f);
        static constexpr uint LEGS[4]={0x9c3a20,0x1b2c58,0x3a2550,0x1f4a45};
        for(int s:{-1,1})g.patch(150,4,[&](float u,float v){return Vertex(V{s*(WIDE+34-20*cosf(u*2*pi*15)),-300+v*3300,GAP-u*1500},Paint(LEGS[which],VELVET,.7f),Q{});},false,float(-s));
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*5000,LINTEL+60,GAP-v*1500},dark,Q{},-Y);},false,1);
        // From 1912 on, fire gets at the frame itself.
        const float hot=which==0?0:which==1?.45f:which==2?.72f:1;
        if(hot>0)for(int s:{-1,1}){Site f{{s*(WIDE+120),30,GAP+120},420,900*hot,4,-9,.1f,999};blaze(g,f,t,40+s);if(which>1){Site h{{s*1500.f,LINTEL+150,GAP+90},620,420*hot,5,-9,.1f,999};blaze(g,h,t,44+s);}}
    }
    void ground(Mesh& g,V k,float rough=.5f)const{g.patch(24,10,[&](float u,float v){return Vertex(V{(u-.5f)*5200,SILL,GAP-v*1500},Paint(k,ENAMEL,rough),Q{},Y);});}
    void back(Mesh& g,int cloth,V wash=V{1,1,1})const{art.cloth(g,cloth,24,14,[&](float u,float v){return V{(u-.5f)*5250,SILL-20+v*2730,FAR};},wash);}
    void sheetOn(Mesh& g,int which,Frame at,float mm,float thick=12)const{art.flat(g,which,at,mm,thick);}

    // ---------------------------------------------------------------- 1921
    V hood()const{return {-420,SILL+560,-880};}
    float carX(float t)const{return 420+3600*(1-smooth(sat((t-MIDGLEY-.5f)/1.5f)))-5200*leave(t,SEE-.1f,1.0f);}
    void motorcar(Mesh& g,float t)const{
        if(t>WASH-.13f)return;
        const float mm=1.72f,x=carX(t),beat=S.beat(t);
        float knock=0,bangs[3]={S.time(ceilf(S.beat(NOTION+.2f))),S.time(ceilf(S.beat(NOTION+.2f))+2),S.time(ceilf(S.beat(NOTION+.2f))+4)};
        for(float b:bangs)knock+=t>b?expf(-(t-b)*7)*sinf((t-b)*46):0;
        float purr=t>HUM-.1f?4*sinf(pi*beat):0;
        Frame f=Frame{{x,SILL+52,-1050}}.turn(Z,.030f*knock);
        art.flat(g,art.car,f*Frame{{0,purr+18*fabsf(knock),0}},mm,26);
        for(float px:{216.f,800.f}){Scope w(g,Frame{{x+(px-500)*mm,SILL+52+66*mm,-1024}}.turn(Z,-(x-420)/215));art.flat(g,art.wheel_,Frame{{0,-125*1.42f*.86f,0}},1.42f*.86f,22);}
        for(int k=0;k<3;k++){float a=enter(t,bangs[k]-.05f,.12f,.3f)*(1-leave(t,bangs[k]+.42f,.18f));if(a>0)art.flat(g,art.bang,Frame{{x-620.f+k*150,SILL+520+k*110.f,-900.f+k*20}}.turn(Z,(k-1)*.16f),1.35f*a+.01f,12);}
        // Then it hums.
        for(int k=0;k<5;k++){float s0=HUM+.15f+k*.42f,u=(t-s0)/2.0f;if(u<0||u>1)continue;art.flat(g,art.note,Frame{{x-860-300*u-40.f*k,SILL+330+1150*u,-960.f+12*k}}.turn(Z,.22f*sinf(u*7+k)),.95f*sinf(pi*std::min(1.f,u*3+.0f)*.5f)*(1-ss(.8f,1.f,u))+.01f,10);}
    }
    static void drum(Mesh& g,V o,float r,float h,Paint p){Craft c(g);c.spin(o,{{0,0},{r,0},{r,h*.32f-8},{r+8,h*.32f},{r,h*.32f+8},{r,h*.66f-8},{r+8,h*.66f},{r,h*.66f+8},{r,h-6},{r+8,h},{r-6,h+2},{0,h-4}},p,48);}
    void world21(Mesh& g,float t)const{
        frame(g,0,t);ground(g,rgb(0xa87a58));back(g,art.garage);
        Craft c(g);Paint red(0xc0342a,ENAMEL,.32f),cream(0xf3e6c8,MATTE,.4f);
        {   // the pump
            Scope at(g,Frame{{1690,SILL,-1080}}.turn(Y,-.25f));
            c.box({0,40,0},{420,80,360},14,black);c.box({0,620,0},{320,1090,270},40,red);c.box({0,1190,0},{250,60,220},14,gilt);
            c.box({0,860,138},{210,250,14},8,cream);for(int i=0;i<8;i++){float a=(-60+i*17)*deg;g.rod({86*sinf(a),815+86*cosf(a),148},{100*sinf(a),815+100*cosf(a),148},3,Paint(0x17151a));}
            {float a=(t<HUM?-40+20*sinf(t*2):-40+80*sat((t-LEAD)/3))*deg;g.rod({0,815,150},{84*sinf(a),815+84*cosf(a),150},4,red,8);}
            g.rod({0,1215,0},{0,1290,0},40,gilt,20);g.oval({0,1430,0},{165,165,110},Paint(V{1.15f,.98f,.72f},LAMP,.4f),32,20);
            art.flat(g,art.labelGas,Frame{{0,1388,112}},.60f,4);art.flat(g,art.labelGas,Frame{{0,470,140}},.66f,5);
            g.curve({Q{165,900,0,15},Q{290,700,60,15},Q{260,330,90,15},Q{178,560,60,15}},Paint(0x1a181c,MATTE,.6f),30,10);
        }
        motorcar(g,t);
        if(t>KNEW-.13f&&t<WASH-.13f){ // two placards on one pole
            float a=enter(t,KNEW+.05f,.40f,.12f),b=enter(t,UNPROVEN+.18f,.26f,.30f);V o{960,SILL,-420};
            g.rod(o+Y*(a-1)*1900,o+Y*((a-1)*1900+1700),15,Paint(0x8a5a30,WOOD,.5f),12);
            art.flat(g,art.poison,Frame{o+V{0,(a-1)*1900+1060,24}}.turn(Z,.03f),1.40f,14);
            if(b>0)art.flat(g,art.unproven,Frame{o+V{0,1060+(1-b)*1500,56}}.turn(Z,-.07f*b),1.46f,14);
        }
        if(t>WASH-.13f&&t<POISONED-.13f){
            V o=basinAt()-Y*760;drum(g,o,235,640,red);art.flat(g,art.labelGas,Frame{o+V{0,250,248}},.98f,5);
            c.spin(o+Y*640,{{0,0},{120,0},{270,120},{300,126},{300,140},{262,132},{118,20},{0,16}},Paint(0xf4efe2,MATTE,.24f),56);
            g.patch(40,8,[&](float u,float v){float a=u*tau,r=236*v;return Vertex(o+V{r*sinf(a),740+2.5f*sinf(r*.10f-t*9)*(1-v),r*cosf(a)},Paint(0xd98a1e,GLAZE,.10f),Q{},Y);},true);
            // A press camera on legs, and its flash.
            Scope cam(g,Frame{camera()}.turn(Y,-1.12f));for(int k=0;k<3;k++){float a=k*tau/3;g.rod({0,980,0},{260*sinf(a),0,260*cosf(a)},14,Paint(0x8a5a30,WOOD,.5f),10);}
            c.box({0,1080,-40},{230,230,150},10,Paint(0x3a2218,WOOD,.4f));for(int k=0;k<5;k++)c.box({0,1080,50+k*26.f},{200-k*10.f,200-k*10.f,20},4,Paint(0x231f22,CLOTH,.8f));g.tube(28,8,[&](float u){float a=u*tau;return four(V{58*sinf(a),1080+58*cosf(a),190},12);},gilt);g.oval({0,1080,182},{54,54,20},Paint(0x223040,GLAZE,.08f),24,12);
        }
        if(t>POISONED-.13f){
            // A bed stood on end, so that the house can see him.
            V o=BED;for(int s:{-1,1}){g.rod(o+V{s*470.f,0,-150},o+V{s*470.f,1880,-150},22,gilt,16);g.oval(o+V{s*470.f,1910,-150},{40,40,40},gilt,20,14);}
            for(float y:{1560.f,1840.f})g.rod(o+V{-470,y,-150},o+V{470,y,-150},16,gilt,12);for(int i=-4;i<=4;i++)g.rod(o+V{i*94.f,1560,-150},o+V{i*94.f,1840,-150},9,gilt,10);
            c.box(o+V{0,800,-170},{900,1600,60},24,Paint(0xf3ead6,MATTE,.8f));
            g.patch(30,20,[&](float u,float v){float x=u*2-1,y=v*2-1,z=90*powf(sat(1-powf(fabsf(x),3.5f)),.5f)*powf(sat(1-powf(fabsf(y),3.5f)),.5f);return Vertex(o+V{x*340,1370+y*190,-150+z},Paint(0xfbf6ea,MATTE,.8f),Q{});},false,-1);
            // a quilt of fans
            g.patch(60,40,[&](float u,float v){float x=(u-.5f)*900,y=60+v*880;float puff=14*fabsf(sinf(u*pi*6))*fabsf(sinf(v*pi*6));V p=o+V{x,y,120+60*cosf(u*pi-pi/2)-70*powf(fabsf(u*2-1),6)+puff+14*sinf(v*5)};bool k=(int(u*6)+int(v*6))&1;return Vertex(p,Paint(v>.93f?rgb(0xf5ead2):k?rgb(0x2c7a69):rgb(0x3f9684),VELVET,.8f),Q{x,y,2,0});});
            // the doctor's report
            V q{760,SILL,-470};float s1=enter(t,t0("got",POISONED)-.05f,.16f,.3f),s2=enter(t,AGAIN+.10f,.16f,.3f);
            g.rod(q+V{0,0,-30},q+V{0,560,-30},18,gilt,12);c.cylinder(q+V{0,14,-30},190,28,black,32,5);
            Frame r=Frame{q+Y*500}.turn(Z,-.03f);art.flat(g,art.report,r,1.52f,16);
            if(s1>0)art.flat(g,art.stampOne,r*Frame{{0,365,22+260*(1-s1)}}.turn(Z,.05f),1.50f*(1+.7f*(1-s1)),3);
            if(s2>0)art.flat(g,art.stampTwo,r*Frame{{0,60,26+260*(1-s2)}}.turn(Z,-.05f),1.50f*(1+.7f*(1-s2)),3);
        }
    }
    static constexpr V BED{-620,SILL,-620};
    V basinAt()const{return {-420,SILL+760,-470};}
    V camera()const{return {900,SILL,-330};}
    float flash(float t)const{float f=0;for(float at:{PRESS+.35f,SAFE+.15f,t0("can be")-.05f})if(t>at)f=std::max(f,expf(-(t-at)*7));return f;}

    // ---------------------------------------------------------------- 1912
    float tilt(float t)const{return t<TRADE-.13f?.030f:t<SAFER-.13f?.046f:t<PASS-.13f?.060f:.078f;} // it changes only on a cut
    Frame deck(float t)const{return Frame{{900,640,-820}}.turn(Z,tilt(t));}
    float boatY(float t)const{return mix(700.f,350.f,smooth(sat((t-TITANIC-.6f)/14)))+7*sinf(t*1.3f);}
    static constexpr float BOATX=-1390;
    void waves(Mesh& g,float t,float rise)const{
        for(int k=0;k<4;k++)art.flat(g,art.wave,Frame{{90*sinf(t*.55f+k*1.9f)+(k&1?160.f:-160.f),-330+rise+k*46.f+22*sinf(t*.8f+k*2.2f),GAP-60.f-k*(k==3?300.f:190.f)}},3.55f,10,V{1,1,1}*(1.05f-.17f*k));
    }
    void world12(Mesh& g,float t)const{
        frame(g,1,t);back(g,art.sea);waves(g,t,mix(0.f,150.f,sat((t-TITANIC)/15)));
        art.flat(g,art.berg,Frame{{-1850,240,-1470}},1.35f,10,V{.8f,.86f,.95f});
        Craft c(g);
        {   Scope d(g,deck(t));
            art.flat(g,art.liner,Frame{{150,0,-560}},2.05f,20);
            c.box({150,-30,0},{3500,60,1000},8,Paint(0xb07a48,WOOD,.4f));for(int i=-13;i<=13;i++)c.box({150+i*130.f,1.5f,0},{4,5,1000},1,Paint(0x6a4426,WOOD,.6f));
            // the hull, and its row of lit portholes
            c.box({150,-560,430},{3500,1010,60},6,Paint(0x16161b,ENAMEL,.35f));c.box({150,-46,440},{3510,50,80},6,Paint(0xf3ead6,MATTE,.4f));c.box({150,-86,464},{3500,12,12},3,gilt);
            for(int i=0;i<13;i++){V o{-1440+i*262.f,-250,462};g.oval(o,{46,46,10},Paint(V{1.5f,1.02f,.46f},LAMP,.4f),20,8);g.tube(24,8,[&](float u){float a=u*tau;return four(o+V{50*sinf(a),50*cosf(a),6},9);},gilt);}
            // the rail, and a string of lights behind the party (never through a hat)
            for(int i=0;i<=14;i++)g.rod({-1590+i*248.f,0,410},{-1590+i*248.f,330,410},10,Paint(0xf3ead6,MATTE,.4f),10);for(float y:{120.f,225.f,330.f})g.rod({-1590,y,410},{1890,y,410},y>300?15:8,y>300?Paint(0x8a5a30,WOOD,.35f):Paint(0xf3ead6,MATTE,.4f),10);
            for(int i=0;i<=26;i++){float u=i/26.f,x=mix(-1500.f,1850.f,u);g.oval({x,1690-90*fabsf(sinf(u*pi*3)),-400},{20,24,20},Paint(V{1.7f,1.15f,.5f},LAMP,.4f),12,8);}
            g.tube(60,6,[&](float u){return four(V{mix(-1500.f,1850.f,u),1714-90*fabsf(sinf(u*pi*3)),-400},4);},Paint(0x1a181c));
            // the bar, where one glass has started to travel
            c.box({420,360,-200},{1050,720,260},14,Paint(0x6a3a24,WOOD,.35f));c.box({420,738,-190},{1130,34,320},8,Paint(0xf3ead6,MATTE,.25f));for(int i=0;i<5;i++)c.box({20.f+i*200,370,-62},{150,560,12},4,gilt);
            for(int i=0;i<4;i++){float go=i==0?smooth(sat((t-t0("lighted")+.1f)/1.9f)):0;V o{(i==0?700.f:760.f+i*64)-820*go,756,-130.f-26*(i&1)};if(go>=1)continue;
                c.spin(o,{{0,0},{26,0},{26,3},{4,9},{4,62},{20,80},{27,128},{25,128},{17,82},{0,70}},Paint(0xe8f0f0,GLAZE,.08f),20);g.oval(o+Y*98,{19,20,19},Paint(V{1.0f,.72f,.26f}*.9f,GLAZE,.1f),14,10);}
        }
        // The lifeboat: room for sixty-five, and one passenger.
        float y=boatY(t);
        art.flat(g,art.boat,Frame{{BOATX,y,-820}},1.42f,18,V{.42f,.38f,.34f});art.flat(g,art.boat,Frame{{BOATX,y-10,-470}},1.42f,24);
        c.box({BOATX,y+150,-645},{900,20,330},5,Paint(0x8a5a30,WOOD,.6f));
        for(int s:{-1,1}){g.rod({BOATX+s*560.f,y+385,-640},{BOATX+s*560.f,2700,-640},9,Paint(0xcdb58a,CLOTH,.9f),8);c.box({BOATX+s*560.f,y+420,-640},{50,90,60},10,Paint(0x8a5a30,WOOD,.5f));}
    }

    // ---------------------------------------------------------------- 1986
    void ash(Mesh& g,float t)const{
        for(int i=0;i<230;i++){float a=sinf(i*12.9898f)*43758.5f,b=sinf(i*78.233f)*24634.6f,c=sinf(i*39.42f)*15731.7f;a-=floorf(a);b-=floorf(b);c-=floorf(c);
            float y=b-t*(.050f+.030f*c);y-=floorf(y);V p{(a-.5f)*4500+60*sinf(t*.8f+i),SILL+y*2400,GAP-80-c*1300};float r=5+7*c;
            g.oval(p,{r,r*.5f,r*.8f},Paint(V{.62f,.62f,.66f}*(.6f+.4f*c),LAMP,.6f),6,4);}
    }
    void world86(Mesh& g,float t)const{
        frame(g,2,t);ground(g,rgb(0x5a5058),.6f);back(g,art.town);ash(g,t);Craft c(g);
        {   Scope w(g,Frame{{1230,SILL+960,-1420}});art.flat(g,art.wheelBig,Frame{}.turn(Z,t*.10f)*Frame{{0,-500*1.72f,0}},1.72f,14,V{.74f,.72f,.72f});}
        for(int s:{-1,1})g.rod({1230,SILL+960,-1450},{1230+s*420.f,SILL,-1450},24,Paint(0x8a7a5a,MATTE,.6f),10);
        // a string of coloured bulbs and a wedding table
        for(int i=0;i<=30;i++){float u=i/30.f;V p{mix(-2100.f,2100.f,u),SILL+2060-190*fabsf(sinf(u*pi*3)),-620};static const V k[3]={V{1.6f,.95f,.40f},V{1.4f,.36f,.24f},V{.62f,1.1f,.9f}};g.oval(p,{24,30,24},Paint(k[i%3],LAMP,.4f),12,8);}
        g.tube(80,6,[&](float u){return four(V{mix(-2100.f,2100.f,u),SILL+2088-190*fabsf(sinf(u*pi*3)),-620},4);},Paint(0x1a181c));
        if(t<READ-.13f){V o{1340,SILL,-760};c.box(o+Y*560,{900,24,420},6,Paint(0xf6efe0,CLOTH,.9f));
            g.patch(60,10,[&](float u,float v){float a=u*tau,x=470*std::clamp(1.35f*cosf(a),-1.f,1.f),z=230*std::clamp(1.35f*sinf(a),-1.f,1.f);return Vertex(o+V{x*(1.05f-.05f*v)+10*sinf(a*14)*(1-v),560*v,z*(1.05f-.05f*v)+10*cosf(a*14)*(1-v)},Paint(0xf6efe0,CLOTH,.9f),Q{x,v*500,0,0});},true,-1);
            for(int k=0;k<3;k++)c.cylinder(o+V{0,612+k*96.f,0},190-k*52.f,96,Paint(0xfbf4e6,MATTE,.6f),40,10);for(int k=0;k<3;k++)for(int i=0;i<12;i++){float a=i*tau/12,r=190-k*52.f;g.oval(o+V{r*sinf(a),570+k*96.f+10,r*cosf(a)},{17,14,17},Paint(0xe8a0a0,MATTE,.6f),10,6);}}
        if(t>READ-.13f){ // the official's desk
            V o{640,SILL,-520};c.box(o+V{0,400,0},{1050,800,420},12,Paint(0x5a4030,WOOD,.45f));c.box(o+V{0,812,10},{1130,30,480},8,Paint(0x6a4a34,WOOD,.4f));for(int i:{-1,0,1})c.box(o+V{i*320.f,430,214},{270,560,12},6,Paint(0x6e4e38,WOOD,.45f));
            for(int k=0;k<4;k++)c.box(o+V{-330.f+6*k,835+k*13.f,40},{260,12,190},2,Paint(0xefe6d2,PAPER,.9f));
        }
    }
    // The child's meter: the needle goes to the far end and stays there.
    void dosimeter(Mesh& g,Frame at,float t)const{
        Scope s(g,at);Craft c(g);c.box({0,130,-34},{360,300,60},16,Paint(0x3a5a4a,ENAMEL,.5f));art.flat(g,art.meter,Frame{},.62f,5);
        float p=mix(.10f,.95f,enter(t,READ+.15f,.8f,.4f))+.015f*sinf(t*9);if(t<READ-.13f)p=.93f+.012f*sinf(t*8);float a=(-62+124*p)*deg;V o{0,43,6};
        g.rod(o,o+V{170*sinf(a),170*cosf(a),0},4,Paint(0xc0281f),8);g.oval(o,{12,12,6},Paint(0x17151a),14,8);
    }
    static constexpr V RADIO{-820,1225,-1500};
    void radio(Mesh& g,float t)const{ // the "godfather" is only ever a voice on the wireless
        if(t<GODFATHER-.2f||t>TODAY)return;
        Craft c(g);const float mm=.60f,W=760*mm,H=900*mm;float in=1;
        Scope s(g,Frame{RADIO}.turn(Y,-.12f));(void)in;
        c.box({0,H*.5f,-90},{W+30,H+26,190},40,Paint(0x5a2f18,WOOD,.35f));art.flat(g,art.radio,Frame{{0,0,8}},mm,6);
        float pulse=.8f+.5f*sinf(t*13)*sinf(t*5);g.oval({0,H+20,-90},{16,16,16},Paint(V{1.5f,.4f,.1f}*pulse,LAMP,.4f),12,8);
        float b=enter(t,ATLEAST-.15f,.35f,.2f)*(1-leave(t,HONEST+.1f,.3f));if(b>0)art.flat(g,art.balloon,Frame{{470,H*.62f,60}},.92f*b+.01f,10);
    }

    // ---------------------------------------------------------------- today
    static constexpr V CASE{-900,SILL,-800},SAFEBOX{1260,SILL,-980};
    V along(float u)const{ // the way the wire takes, from the box to the other firm
        static const V k[7]={{-560,700,-770},{-430,420,-640},{-330,172,-520},{60,172,-420},{520,172,-560},{800,240,-620},{860,1230,-640}};
        float x=u*6;int i=std::clamp(int(x),0,5);float f=x-i;V a=k[std::max(0,i-1)],b=k[i],c=k[i+1],d=k[std::min(6,i+2)];
        return .5f*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f);
    }
    void worldNow(Mesh& g,float t)const{
        frame(g,3,t);ground(g,rgb(0x5f8d8c),.35f);back(g,art.lab);Craft c(g);
        {   // the glass box and the machine in it
            Scope b(g,Frame{CASE});c.box({0,220,0},{860,440,560},14,Paint(0xf3ead6,MATTE,.4f));c.box({0,452,0},{900,30,600},8,gilt);art.flat(g,art.boxSign,Frame{{0,150,286}},1.25f,8);
            for(int x:{-1,1})for(int z:{-1,1})g.rod({x*380.f,466,z*240.f},{x*380.f,1290,z*240.f},12,gilt,10);for(float y:{470.f,1290.f}){for(int z:{-1,1})g.rod({-380,y,z*240.f},{380,y,z*240.f},12,gilt,10);for(int x:{-1,1})g.rod({x*380.f,y,-240},{x*380.f,y,240},12,gilt,10);}
            g.patch(2,2,[&](float u,float v){return Vertex(V{mix(-250.f,-60.f,u)+v*160,480+v*790,238},Paint(0xffffff,GLASS,.05f),Q{},Z);});
            float busy=t<HACKED?ss(TODAY,TODAY+.8f,t):1;V o{0,880,0};
            for(int i=0;i<150;i++){float a=i*2.39996f+t*(.35f+.25f*busy),z=1-2*(i+.5f)/150,r=root(1-z*z);float R=215+20*sinf(t*2.4f+i*.7f);V d{r*cosf(a),z,r*sinf(a)};float p=.5f+.5f*sinf(t*3.1f+i*1.3f);g.oval(o+d*R,{9+6*p,9+6*p,9+6*p},Paint(mix(V{.18f,.75f,.62f},V{1.5f,.55f,.32f},p*busy)*(.7f+.8f*p),LAMP,.4f),8,6);}
            g.oval(o,{92,92,92},Paint(V{1.3f,.46f,.26f}*(.75f+.25f*sinf(t*3)),LAMP,.4f),28,18);
        }
        // The wire goes out through a hole no bigger than a coin.
        float out=smooth(sat((t-t0("broke out")+.05f)/1.55f));
        if(out>0){g.tube(150,8,[&](float u){return four(along(u*out),13);},Paint(0x1a181c,MATTE,.5f));V p=along(out);g.oval(p,{22,22,22},Paint(V{1.6f,.6f,.3f},LAMP,.4f),14,10);
            for(int i=0;i<5;i++){float u=t*.9f+i*.2f;u-=floorf(u);if(t>HACKED+.5f){float back_=1-u;V q=along(back_);g.oval(q+Y*4,{24,24,24},Paint(V{.5f,1.5f,1.2f},LAMP,.4f),12,8);}}}
        {   Scope b(g,Frame{SAFEBOX}.turn(Y,-.20f));const float mm=1.50f;c.box({0,500*mm,-190},{560*mm+20,1000*mm+20,376},10,Paint(0x274460,ENAMEL,.4f));art.flat(g,art.firm,Frame{{0,0,2}},mm,6);
            float open=smooth(sat((t-t0("firm")+.05f)/.55f));V o{0,640*mm,8+300*open};art.flat(g,art.drawer,Frame{o},mm,10);
            if(open>.01f){c.box({0,640*mm+90,8+150*open},{470*mm,160,300*open},4,Paint(0x3a5a78,ENAMEL,.5f));float up=enter(t,t0("cheat")-.25f,.45f,.2f);if(up>0)art.flat(g,art.answers,Frame{{-40,mix(640*mm+176,640*mm+350,up),8+mix(290.f,170.f,up)*open}}.turn(Z,.06f*up).turn(X,(up-1)*pi*.5f),1.05f,5);}
        }
        // The makers' answer: a card on the door.
        float card=enter(t,PAUSED+.25f,.55f,.16f);if(card>0){Frame f=Frame{CASE+V{0,520+(1-card)*1900,300}}.turn(Z,.03f*sinf(t*1.7f)*card);art.flat(g,art.backSoon,f,1.02f,10);for(int s:{-1,1})g.rod(f.at({s*280.f,600,0}),f.at({0,900,0}),5,Paint(0xd0583c),6);}
    }

    // ================================================================ the dark: a man, a sum of money, and a dream
    void dark(Mesh& g,float t)const{
        if(t<LEARN-.13f)g.patch(20,10,[&](float u,float v){return Vertex(V{(u-.5f)*14000,0,2400-v*9000},Paint(0x0c0c12,ENAMEL,.16f),Q{},Y);},false,-1); // after that it's all water
        // stars, a few to begin with, all of them on "the stars"
        float many=.12f+.88f*ss(STARS-.2f,STARS+1.2f,t)*(1-ss(LEARN-1,LEARN,t))+.25f*ss(WITHAI-.2f,WITHAI+1,t);
        for(int i=0;i<520;i++){float a=sinf(i*12.9898f)*43758.5f,b=sinf(i*78.233f)*24634.6f,c=sinf(i*39.42f)*15731.7f;a-=floorf(a);b-=floorf(b);c-=floorf(c);V p{(a-.5f)*13000,-200+8200*b,-3600-900*c};float r=5+11*c*c*c;g.oval(p,{r,r,r},Paint(mix(V{1.f,.9f,.72f},V{.8f,.9f,1.f},a)*(many*(.35f+1.2f*c)*(.75f+.25f*sinf(t*(1+b)+i))),LAMP,.4f),6,4);}
        if(t<LEARN-.13f){
            float on=ss(BRIDGE-.05f,BRIDGE+.3f,t)*(1-ss(HARDER-.1f,HARDER+.5f,t));
            if(on>.003f){const V w=WARNING();art.shine(g,art.danger,Frame{w}.turn(Y,-.32f),1.35f,.03f+.92f*on);for(int s:{-1,1})g.rod(w+V{s*500.f,695,-10},w+V{s*500.f,5100,-10},5,Paint(0x2a2830),6);}
            // His salary comes down in front of the warning, and hides it from him and from us.
            float a=enter(t,SALARY-.05f,.9f,.10f)*(1-leave(t,HARDER-.05f,.7f));if(a>0){Frame f=Frame{ENVELOPE()+Y*((1-a)*2600)}.turn(Y,-.30f).turn(Z,.022f*sinf(t*1.5f));art.flat(g,art.salary,f,PAY,14);for(int s:{-1,1})g.rod(f.at({s*250*PAY,436*PAY,0}),f.at({s*250*PAY,5200,0}),5,Paint(0xd0a148,BRASS,.4f),6);}
            // Three lantern slides, each lit on its word.
            const float at[3]={CURE,STARS,COULD};const int which[3]={art.cure,art.stars_,art.could};
            if(t>DREAM-.3f)for(int i=0;i<3;i++){float glow=ss(at[i]-.12f,at[i]+.5f,t);float hush=.05f*ss(DREAM-.2f,DREAM+.8f,t);if(glow+hush<.003f)continue;Frame f=Frame{{(i-1)*1330.f,520+16*sinf(t*.9f+i*2),-1150.f+(i==1?-160.f:0.f)}}.turn(Y,-(i-1)*.30f);art.shine(g,which[i],f,1.62f,hush+.80f*glow);}
        }else{
            // Black water, a toy ship, and what we learned from it.
            auto water=[&](float x0,float x1,float lit){for(int k=0;k<8;k++)art.shine(g,art.wave,Frame{{(x0+x1)*.5f+60*sinf(t*.6f+k*1.7f)+(k&1?90.f:-90.f),120-k*70.f-std::max(0,k-3)*90.f+12*sinf(t*.8f+k*2),-700+k*(k<4?170.f:128.f)}},(x1-x0)/1500,lit*(k<4?.62f-.10f*k:.30f-.045f*(k-4)),V{.8f,.9f,1.f});}; // the last four fill the foot of the frame
            if(t<WITHAI-.13f){
                float sink=smooth(sat((t-t0("sinking")+.15f)/1.7f)),next=smooth(sat((t-MORE+.15f)/1.0f));
                if(sink<1){Scope s(g,Frame{{-300-300*sink,250-760*sink*sink,-560}}.turn(Z,.42f*smooth(sink)));art.shine(g,art.toyShip,Frame{},1.9f,.85f*(1-sink*.6f));}
                if(next>0){Frame f{{400+2600*(1-next),250+8*sinf(t*1.1f),-560}};art.shine(g,art.toyShip,f,1.9f,.85f);
                    for(int i=0;i<14;i++){float at=t0("lifeboats")+i*.075f,p=enter(t,at,.22f,.5f);if(p<=0)continue;float x=(i-6.5f)*130;art.shine(g,art.toyBoat,f*Frame{{x*.86f,455+34*(i&1)+140*(1-p),20.f+6*(i&1)}},.62f*p+.01f,1.0f);}}
                water(-3200,3200,1);
            }else{
                // One ship carries everyone. The other mooring is empty.
                Frame f=Frame{{-880,250+9*sinf(t*.9f),-560}}.turn(Z,.010f*sinf(t*.7f));art.shine(g,art.globe,f*Frame{{-10,480,-30}},1.18f,.80f);art.shine(g,art.toyShip,f,1.75f,.85f);
                water(-4000,3600,1);
                float empty=ss(NOSECOND-.05f,NOSECOND+.25f,t);
                for(int s:{-1,1}){V o{1180+s*620.f,150,-300};g.rod(o-Y*300,o+Y*230,46,Paint(V{.42f,.30f,.17f}*(.15f+.85f*empty),LAMP,.6f),18);g.rod(o+Y*230,o+Y*262,60,Paint(V{.75f,.56f,.24f}*(.15f+.85f*empty),LAMP,.6f),18);}
                g.tube(50,8,[&](float u){float x=mix(-620.f,120.f,u);return four(V{1180+x,330-260*sinf(pi*std::min(1.f,u*1.05f))-90*u,-290},15);},Paint(V{.62f,.50f,.32f}*(.12f+.88f*empty),LAMP,.6f));
            }
        }
    }
    V WARNING()const{return OPENING<1?V{560,1350,-420}:V{980,900,-420};} // the DANGER sign; nearer to him and higher in the phone shape
    V ENVELOPE()const{return OPENING<1?V{551,1289,250}:V{954,868,250};}static constexpr float PAY=1.68f; // on the line from the camera to the DANGER sign, and as large

    // ================================================================ the last words
    static constexpr V FRIDGE{1150,0,60};
    float fridgeOpen(float t)const{return smooth(sat((t-t0("invented")+.2f)/.6f));}
    void fridge(Mesh& g,float t)const{
        if(t<FREON-.13f||t>OZONE-.13f)return;
        Scope at(g,Frame{FRIDGE}.turn(Y,-.22f));Craft c(g);Paint white(0x9fb4b0,MATTE,.22f),steel(0xc8ccd0,STEEL,.3f);
        for(int x:{-1,1})for(int z:{-1,1})g.curve({Q{x*430.f,190,z*270.f,34},Q{x*460.f,90,z*290.f,24},Q{x*450.f,6,z*285.f,30}},white,14,10);
        // the cabinet, open to the front
        c.box({0,1010,-330},{1040,1680,50},14,white);for(int s:{-1,1})c.box({s*495.f,1010,0},{60,1680,680},20,white);c.box({0,195,0},{1040,60,680},16,white);c.box({0,1835,0},{1040,60,680},16,white);
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*930,225+v*1580,-300},Paint(V{.62f,.86f,1.0f}*1.0f,LAMP,.5f),Q{},Z);});
        for(int k=0;k<4;k++){c.cylinder({0,1890+k*62.f,0},330-k*18.f,44,k&1?steel:white,48,10);}c.cylinder({0,2150,0},250,60,white,48,20);
        art.flat(g,art.freon,Frame{{0,1868,350}},1.20f,20);
        // the door, on its hinge: it opens away from Felix, who has a hand out to the inventor
        {float a=1.92f*fridgeOpen(t);Scope d(g,Frame{{525,1010,345}}.turn(Y,a));c.box({-520,0,30},{1040,1680,70},26,white);c.box({-520,0,-12},{900,1500,30},12,Paint(0xd6e4ea,MATTE,.4f));c.box({-960,40,86},{46,250,46},12,steel);for(float y:{-600.f,600.f})c.box({-30,y,70},{90,40,16},6,steel);}
        // cold air rolling out
        for(int i=0;i<22;i++){float u=t*.35f+i*.177f;u-=floorf(u);const float s=fridgeOpen(t)*sinf(pi*u),x=sinf(i*7.1f)*400*(1+u*.6f);for(int q=0;q<3;q++){const float w=s*(q?.72f:1.f);g.oval({x+(q-1)*(q?95.f:0.f)*s,250-165*u+(34+30*u)*s*(q?.55f:1.f),400+560*u+14*q},{(92+66*u)*w+.1f,(58+34*u)*w+.1f,(70+50*u)*w+.1f},Paint(0xdcecf4,PAPER,.9f),18,10);}}
    }
    // The Earth, its thin blue shield, and the hole.
    float hole(float t)const{return .36f*enter(t,HOLE-.05f,.35f,.25f)*(1-smooth(sat((t-FIX+.05f)/.75f)));}
    static constexpr V EARTH{300,-560,-700};
    void skyward(Mesh& g,float t)const{
        art.shine(g,art.sky,Frame{{0,-900,-2200}},7.0f,.72f);floor(g);
        art.shine(g,art.globe,Frame{EARTH-Y*(350*4.1f)},4.1f,.78f);
        const float R=1900,gap=hole(t),at=.10f;
        auto band=[&](float from,float to,int s){g.patch(70,5,[&](float u,float v){float a=mix(from,to,u),edge=gap>.003f?(s>0?1-u:u):1;float torn=gap>.003f?.035f*sinf(v*17+s)*expf(-edge*30):0;float r=R+(v-.5f)*150;float w=.55f+.45f*sinf(a*46+t*1.4f)*.3f+.35f*(1-fabsf(v*2-1));return Vertex(EARTH+V{r*sinf(a+torn),r*cosf(a+torn),20},Paint(V{.34f,.86f,1.25f}*w,LAMP,.4f),Q{},Z);},false,1);};
        band(-1.7f,at-gap*.5f,-1);band(at+gap*.5f,1.7f,1);
        // The sun's burning rays: stopped by the shield, let through by the hole.
        V sun{900,4050,-900};g.oval(sun,{430,430,40},Paint(V{1.5f,.92f,.34f},LAMP,.4f),40,20);
        for(int i=0;i<9;i++){float a=(i-4)*.115f+at;bool through=fabsf(a-at)<gap*.42f;const float down=smooth(sat((gap*.42f-fabsf(a-at))/.05f));V hit=EARTH+V{sinf(a),cosf(a),0}*mix(R+90,1440.f,down);V d=unit(hit-sun),n{d.y,-d.x,0};float l=len(hit-sun),on=.55f+.35f*sinf(t*5-i);
            g.patch(2,16,[&](float u,float v){return Vertex(sun+d*(430+v*(l-430))+n*((u-.5f)*mix(20.f,64.f,v))+Z*30,Paint(mix(V{1.3f,.70f,.22f},V{1.6f,.32f,.10f},down)*(on*(.35f+.65f*v)),LAMP,.4f),Q{},Z);});
            if(through)g.oval(hit+Z*46,{120*gap/.36f*down+.1f,36*down+.1f,10},Paint(V{1.6f,.30f,.08f},LAMP,.4f),20,8);}
        // Stitched shut, in gold.
        float sewn=ss(FIX+.25f,FIX+1.0f,t);if(sewn>0)for(int i=0;i<7;i++){float a=at+(i-3)*.045f;if(i/6.f>sewn)break;V d{sinf(a),cosf(a),0},n{d.y,-d.x,0};for(int s:{-1,1})g.rod(EARTH+d*(R-70)+n*(s*26.f)+Z*40,EARTH+d*(R+70)-n*(s*26.f)+Z*40,8,Paint(V{1.4f,.95f,.36f},LAMP,.4f),8);}
        float roll=smooth(sat((t-BANNED+.15f)/.8f));if(roll>0){V o{-1290,2420,-120};const float mm=1.30f,H=1160*mm;const auto& q=art.pieces[art.treaty];
            g.patch(6,30,[&](float u,float v){return Vertex(o+V{(u-.5f)*900*mm,-(1-v)*H*roll,20*sinf(v*3+t)},Paint(V{1,1,1},PRINT,.8f),art.uv(q,P{2+u*(q.w-4),2+(1-(1-v)*roll)*(q.h-4)}));});
            for(float y:{0.f,-H*roll}){g.rod(o+V{-650,y,0},o+V{650,y,0},38,Paint(0xf3e6c8,PAPER,.8f),20);for(int s:{-1,1})g.oval(o+V{s*690.f,y,0},{44,44,44},gilt,18,12);}}
    }

    // ---------------------------------------------------------------- everybody comes
    struct Helper {int who;V at;float from,yaw;};
    vector<Helper> helpers;
    void muster(){
        helpers.clear();int k=0;
        for(int row=0;row<2;row++)for(int s:{-1,1})for(int i=0;i<5;i++){helpers.push_back({(k*5+row)%6,{s*(row?820.f+i*620:1180.f+i*600),0,row?-1080.f:-560.f},bar(1)+.10f*i+.35f*row,0});k++;}
    }
    void crowd(Mesh& g,float t)const{
        if(t<bar(.9f))return;
        float beat=S.beat(t);
        for(size_t i=0;i<helpers.size();i++){auto& h=helpers[i];int s=h.at.x<0?-1:1;float in=smooth(sat((t-h.from)/1.1f));if(in<=0)continue;
            float hop=26*fabsf(sinf(pi*(beat+(i&1)*.5f)*(in<1?2:1)))*(in<1?1.6f:.8f);
            V p=h.at+V{s*4200*(1-in),hop,0};art.flat(g,art.crowd[h.who],Frame{p}.turn(Z,.05f*sinf(pi*(beat+(i&1)*.5f))),2.55f,16);}
        // Pails go along the line, hand to hand, towards the middle.
        for(int s:{-1,1})for(int k=0;k<6;k++){float b=beat*.5f+k,u=b/6-floorf(b/6);float in=ss(bar(1.7f),bar(2.0f),t);if(in<=0)continue;float x=s*mix(4300.f,520.f,u);pail(g,Frame{{x,640+95*fabsf(sinf(u*pi*6)),-470}}.turn(Z,.16f*sinf(u*37)),1.0f*in+.01f,Paint(k&1?0xb9bfc4:0xd0583c,k&1?STEEL:ENAMEL,.34f),1);}
    }
    static void pail(Mesh& g,Frame at,float size,Paint p,float water){
        Scope s(g,at);Craft c(g);
        c.spin({0,-150*size,0},{{0,0},{84*size,0},{88*size,6*size},{116*size,150*size},{122*size,154*size},{122*size,162*size},{112*size,158*size},{80*size,12*size},{0,10*size}},p,28);
        g.tube(20,6,[&](float u){float a=u*pi;return four(V{118*size*cosf(a),4*size+118*size*sinf(a)*.95f,0},4*size+.05f);},Paint(0xb9bfc4,STEEL,.35f));
        if(water>0)g.patch(20,3,[&](float u,float v){float a=u*tau;return Vertex(V{106*size*v*sinf(a),-12*size,106*size*v*cosf(a)},Paint(0x3f93b4,GLAZE,.08f),Q{},Y);},true);
    }
    // A bucketful in the air: ribbons of blue that spread and land.
    static void splash(Mesh& g,V a,V b,float u,float size=1){
        if(u<=0||u>=1.25f)return;
        for(int k=0;k<5;k++){float lag=k*.05f;g.patch(24,4,[&](float s,float v){float q=std::clamp(u*1.25f-s*.34f-lag,0.f,1.f);V p=mix(a,b,q)+Y*(620*size*sinf(pi*q));V side=unit(cross(b-a,Y));float w=(26+150*q)*size*sinf(pi*sat(s*.94f+.03f))*(1-ss(.92f,1.f,q));return Vertex(p+side*((k-2)*60*q*size)+Y*((v-.5f)*w)+Z*(k*9.f),Paint(mix(V{.24f,.66f,.90f},V{.80f,1.05f,1.12f},v),LAMP,.3f),Q{},Z);});}
        for(int i=0;i<26;i++){float q=std::clamp(u*1.15f-.012f*i,0.f,1.f);V p=mix(a,b,q)+Y*(620*size*sinf(pi*q)+90*sinf(i*5.f)*q)+V{120*sinf(i*9.f)*q,0,80*cosf(i*4.f)*q};float r=(8+9*(.5f+.5f*sinf(i*3.f)))*(1-ss(.9f,1.f,q))*size+.1f;g.oval(p,{r,r*1.3f,r},Paint(V{.55f,.92f,1.1f},LAMP,.3f),8,6);}
    }
    // One silk ribbon of steam, the flames' own shape in pearl: it unrolls upward on one swaying line, lets go of the ground, thins and is gone.
    static void wisp(Mesh& g,V o,V side,float w,float h,float u,float t,float seed){
        static const V hue[3]={V{.20f,.23f,.23f},V{.46f,.48f,.45f},V{.86f,.83f,.73f}};
        static const float wide[3]={1,.62f,.26f};
        const V front=cross(side,Y);const float head=1-powf(1-sat(u*1.5f),1.8f),tail=head*.96f*smooth(sat((u-.34f)/.66f)),thin=1-smooth(sat((u-.40f)/.60f));
        auto at=[&](float a){return o+side*(h*(.10f+.09f*a)*powf(a,.6f)*sinf(a*8.6f+seed-t*1.1f))+Y*(h*a);};
        for(int k=0;k<3;k++)g.patch(4,34,[&](float x,float v){
            float a=mix(tail,head,k?mix(.06f*k,1-.05f*k,v):v),half=powf(sinf(pi*powf(v,.72f)),.85f)*(.45f+.55f*a)*(.25f+.75f*thin)*sat(u*9);
            V c=at(a),run=unit(at(a+.02f)-at(a-.02f)),across=unit(cross(front,run));
            return Vertex(c+across*((x-.5f)*w*wide[k]*half)+front*(k*6.f),Paint(hue[k]*(.35f+.65f*thin),LAMP,.4f),Q{},front);
        });
    }
    // Steam where a fire was put out (not where a small one only made way for a bigger one).
    static constexpr size_t DOUSED=3;
    void steam(Mesh& g,float t)const{
        for(size_t f=0;f<fires.size();f++){if(f&&f<DOUSED)continue;float u=(t-fires[f].out)/2.4f;if(u<0||u>1.2f)continue;
            Frame q=Frame{fires[f].at}.turn(Y,fires[f].yaw);
            for(int i=0;i<3;i++){float k=u-.09f*((i*2)%3);if(k<=0||k>=1)continue;wisp(g,q.at({(i-1)*fires[f].w*.29f,40,70.f+i*14}),q.x,std::min(fires[f].w*.12f,86.f),std::min(fires[f].h*.6f+560,1250.f)*(1-.15f*((i*2)%3)),k,t,f*2.7f+i*1.9f);}}
    }
};
} // namespace jf::numbers
