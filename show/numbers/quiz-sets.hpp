#pragma once
// No. 09's scenery: the studio, the revolve, the podium and what each exhibit does. Every cue hangs on a sung word.
// Millimetres. The revolve stands at z=-650, the players work between z=0 and 900, the cameras are beyond z=2700.
#include "quiz-art.hpp"
#include "company.hpp"

namespace jf::numbers {
struct QuizSets {
    QuizArt art;
    Score S{"could-a-superintelligence-do-that"};
    float t0(const string& w,float from=0)const{return S.at(w,from);}

    // ---------------------------------------------------------------- the song's landmarks
    const float LIVE=t0("live"),SHOWTIME=t0("it's the quiz show"),SUPER=t0("superintelligent"),SCARY=t0("scary"),ALWAYS=t0("yes!"),PLEASE=t0("please");
    const float CH1=t0("could a"),Q1=t0("question one"),PHONE=t0("a phone"),FILM=t0("film that"),PFFT=t0("pfft!"),BUZZ1=t0("buzz!"),HUMANS=t0("and some humans"),FACTS=t0("i thought"),FACT=t0("that's the fact");
    const float Q2=t0("question two"),RIP=t0("rip"),INSIDE=t0("can the mind"),PEEP=t0("not a",60),DING2=t0("ding ding",64),HUM=t0("they hum"),TOO=t0("humans did that"),OOH1=t0("ooooh");
    const float CH2=t0("could a",74),Q3=t0("question three"),SMALLEST=t0("what's the"),COPYING=t0("self-copying"),OUTSIDE=t0("look outside"),ALGAE=t0("one algae"),OOH2=t0("ooooh",100);
    const float BONUS=t0("bonus"),TREE=t0("a tree"),WHERE=t0("where'd"),SOIL=t0("the soil"),SUN=t0("the sunlight"),AIR=t0("it's the air"),SPINS=t0("it spins");
    const float BACK=t0("back in"),SWORE=t0("swore"),PREDICT=t0("predict"),THOUSAND=t0("a thousand"),NEVER=t0("never!",PREDICT),FARTOO=t0("far too"),ALPHA=t0("alphafold!"),NARROW=t0("a narrow"),NOBEL=t0("nobel"),TWENTY=t0("twenty",142),LIFE=t0("if life"),MIND=t0("a mind"),FLOOR=t0("nature's");
    const float FINAL=t0("could a",150),REMEMBER=t0("and remember"),EVERY=t0("every trick"),IMAGINE=t0("imagine"),JOIN=t0("join us"),HUMANITY=t0("humanity!");

    static constexpr float REVOLVE=-650,DECK=150;       // the revolve's centre, and the height of its deck
    static constexpr float BRICK_W=780,BRICK_H=260,BRICK_Z=1240; // the proof plaques, laid as the front of a floor
    const V PODIUM{1830,0,260};static constexpr float PODIUM_YAW=-.34f;
    static constexpr V BUTTON{-215,868,-70};            // on the podium, in its own frame
    const V MIC{-2250,0,430};                           // the ribbon microphone the announcer and the stagehand share
    const V BELL{-1690,0,365};
    const V CRATE{-1985,140,150};

    // ---------------------------------------------------------------- the room
static constexpr float PIT=-560;                    // the studio floor, below the stage
    static void flood(Mesh& g){
        // Poured studio floor, dark and polished, running out to the cameras.
        g.patch(40,20,[&](float u,float v){return Vertex(V{(u-.5f)*15000,PIT,8200-v*7000},Paint(0x1b2a31,ENAMEL,.34f),Q{},Y);});
        g.patch(30,14,[&](float u,float v){return Vertex(V{(u-.5f)*13000,-4,BRICK_Z-v*5200},Paint(0x23333a,ENAMEL,.36f),Q{},Y);});
        g.patch(30,4,[&](float u,float v){return Vertex(V{(u-.5f)*13000,mix(PIT,-4.f,v),BRICK_Z-2},Paint(0x12323b,ENAMEL,.5f),Q{},Z);});
    }
    void stage(Mesh& g)const{
        flood(g);
        art.cloth(g,art.floor,30,24,[&](float u,float v){return V{(u-.5f)*6900,0,1240-v*4000};});
        for(auto& v:g.v)if(int(v.p.w)==PRINT)v.n.w=.30f; // waxed
        // The front of the stage: five empty places, waiting for proof.
        Craft c(g);for(int i=0;i<5;i++){V o=slot(i);c.box({o.x,o.y+BRICK_H*.5f,BRICK_Z+4},{BRICK_W+6,BRICK_H+6,10},4,Paint(0x0a1c22,ENAMEL,.5f));for(int k:{0,1})g.rod({o.x-BRICK_W*.5f-4,o.y-4+k*(BRICK_H+8),BRICK_Z+12},{o.x+BRICK_W*.5f+4,o.y-4+k*(BRICK_H+8),BRICK_Z+12},4,Paint(0xd9a441,BRASS,.3f),6);for(int k:{-1,1})g.rod({o.x+k*(BRICK_W*.5f+4),o.y-4,BRICK_Z+12},{o.x+k*(BRICK_W*.5f+4),o.y+BRICK_H+4,BRICK_Z+12},4,Paint(0xd9a441,BRASS,.3f),6);}
        g.tube(2,8,[&](float u){return four(V{(u-.5f)*6900,2,1240},7);},Paint(0xd9a441,BRASS,.3f));
    }
    // On "Nature's just the floor" the studio's back wall sinks out of sight and there's only sky behind it.
    float gone(float t)const{return t>REMEMBER-.11f?0:smooth(sat((t-FLOOR-.55f)/1.5f));}
    void wall(Mesh& g,float t)const{
        const float down=-5600*gone(t),apart=1500*gone(t);
        auto at=[&](float u,float v){float a=(u-.5f)*2.30f;return V{4300*sinf(a),v*4700+down,1500-3900*cosf(a)};};
        art.cloth(g,art.cyc,90,30,at,V{.86f,.82f,.80f});
        // A skirting of gold beads.
        for(int i=0;i<=70;i++){V p=at(i/70.f,0);g.oval(p+V{0,70,30},{26,26,26},Paint(0xd9a441,BRASS,.32f),12,8);}
        for(int s:{-1,1}){
            for(int k=0;k<3;k++)art.flat(g,art.wing,Frame{{s*(2980.f+330*k+apart),0,-900.f+520*k}}.turn(Y,-s*.16f)*(s<0?Frame{}:Frame{{0,0,0},{-1,0,0},{0,1,0},{0,0,1}}),1.95f+.12f*k,14,V{.78f,.80f,.80f}*(1-.13f*k));
        }
    }
    // One warm bulb. `on` above 1 blooms.
    static void bulb(Mesh& g,V p,float r,float on,V hue={1.f,.70f,.34f}){g.oval(p,{r,r,r},Paint(hue*(.06f+on),LAMP,.3f),12,8);}
    // Lights that run round a sign, three to a wave.
    float chase(int i,float t,float awake)const{float b=S.beat(t);return awake*(.85f+1.75f*sat(1.4f*sinf(tau*(i/3.f-b))));}
    void sign(Mesh& g,float t)const{
        float awake=ss(SHOWTIME-.10f,SHOWTIME+.25f,t);
        if(t>JOIN+1.6f)awake*=.0f;
        awake*=mix(1.f,.10f,night(t));
        Frame f{{0,2110,-1560}};const float mm=1.98f;
        art.flat(g,art.logo,f,mm,60,V{1,1,1}*(.62f+.38f*awake));
        const P way[4]={P{60,150},P{1440,100},P{1470,500},P{30,540}};int n=0;
        for(int e=0;e<4;e++){P a=way[e],b=way[(e+1)%4];int m=e&1?6:22;for(int k=0;k<m;k++){P p=a+(b-a)*(k+.5f)/float(m);bulb(g,f.at({(p.x-750)*mm,p.y*mm,46}),23,chase(n++,t,awake));}}
        for(int s:{-1,1})g.rod({s*1050.f,3000,-1580},{s*1050.f,5200,-1580},9,Paint(0x18171c));
    }
    // 1 while the studio is dark for the bridge or the last words.
    float night(float t)const{return std::max(ss(BACK-1.1f,BACK-.2f,t)*(1-ss(ALPHA-.05f,ALPHA+.25f,t)),ss(REMEMBER-.1f,REMEMBER+1.6f,t));}
    // The YES sign is never switched off; it jumps whenever the answer is given.
    float yesGlow(float t)const{
        float on=.0f;if(t>ALWAYS-.02f)on=.92f;
        for(float at:{ALWAYS,t0("yes!",29),t0("yes!",83),t0("yes!",163),DING2,OUTSIDE,AIR,ALPHA,BUZZ1+.1f})if(t>at-.03f)on+=1.1f*expf(-(t-at)*2.4f);
        if(t>JOIN)on*=1-ss(HUMANITY+.6f,HUMANITY+1.6f,t);
        return on;
    }
    void signs(Mesh& g,float t)const{
        art.glow(g,art.yes,Frame{{-1960,1990,-900}}.turn(Y,.30f),1.55f,.05f+yesGlow(t),110);
        for(int i=0;i<18;i++){float a=i*tau/18;V p=Frame{{-1960,1990,-900}}.turn(Y,.30f).at({476*copysignf(powf(fabsf(cosf(a)),.45f),cosf(a)),232+290*copysignf(powf(fabsf(sinf(a)),.45f),sinf(a)),40});bulb(g,p,17,t>ALWAYS-.02f?chase(i,t,mix(1.f,.25f,night(t))):0.f);}
        // APPLAUSE lights for the choir and at the end, when nobody does.
        float clap=0;for(P w:{P{ALWAYS+.8f,PLEASE-.1f},P{t0("hostess!")+.3f,19.0f},P{TOO-.1f,OOH1-.1f},P{FLOOR,FINAL-.3f},P{t0("don't",165)+.4f,REMEMBER-.2f},P{HUMANITY+1.5f,HUMANITY+4.6f}})clap=std::max(clap,ss(w.x,w.x+.06f,t)*(1-ss(w.y,w.y+.06f,t)));
        clap*=.8f+.45f*(sinf(tau*2.2f*t)>0?1:0);
        art.glow(g,art.applause,Frame{{2010,2330,-880}}.turn(Y,-.30f),1.28f,.05f+clap,90);
        float air=t<.35f?0:1.05f;air*=1-ss(HUMANITY+6.05f,HUMANITY+6.12f,t);
        art.glow(g,art.onair,Frame{{2010,2660,-880}}.turn(Y,-.30f),1.0f,.05f+air,90);
    }
    // The grid: pipes and lanterns, and nothing above them.
    void grid(Mesh& g,float t)const{
        Paint pipe(0x1b1b20,STEEL,.5f),can(0x26262c,ENAMEL,.5f);
        float work=ss(SHOWTIME-.05f,SHOWTIME+.2f,t)*(1-.96f*night(t));
        float open=ss(FLOOR-.3f,FLOOR+2.2f,t); // the grid lifts away: this studio has no ceiling
        for(int r=0;r<3;r++){
            float y=3960+r*190+open*(5200+900*r),z=-500+r*850.f;
            g.rod({-4200,y,z},{4200,y,z},22,pipe,10);
            for(int i=-4;i<=4;i++){
                float x=i*860.f+(r&1)*430;
                Scope s(g,Frame{{x,y-60,z}}.turn(X,.62f-.12f*r).turn(Z,-.0002f*x));
                g.rod({0,60,0},{0,-70,0},8,pipe,8);
                g.tube(14,20,[&](float u){return four(V{0,mix(-60.f,-330.f,u),0},mix(92.f,112.f,ss(.2f,.9f,u)));},can);
                g.patch(24,6,[&](float u,float v){float a=u*tau;return Vertex(V{104*v*sinf(a),-318-14*(1-v*v),104*v*cosf(a)},Paint(V{1.f,.86f,.62f}*(.05f+1.7f*work),LAMP,.3f),Q{},-Y);},true);
                for(int k=0;k<4;k++){float a=k*pi*.5f+pi/4;V o{118*sinf(a),-335,118*cosf(a)},w=unit(V{cosf(a),0,-sinf(a)});g.patch(2,2,[&](float u,float v){return Vertex(o+w*((u-.5f)*150)+unit(V{sinf(a)*.5f,-1,cosf(a)*.5f})*(v*130),can);},false,1);g.patch(2,2,[&](float u,float v){return Vertex(o+w*((u-.5f)*150)+unit(V{sinf(a)*.5f,-1,cosf(a)*.5f})*(v*130),can.tint(.6f));},false,-1);}
            }
        }
    }
    // Behind the wall: night, stars, and marquee lights going up for ever.
    void sky(Mesh& g,float t)const{
        const float on=ss(FLOOR+.4f,FLOOR+1.8f,t),dusk=ss(FLOOR+.05f,FLOOR+.9f,t); // the dark overhead turns out to be a sky
        g.patch(40,60,[&](float u,float v){float a=(u-.5f)*2.6f;V low{.030f,.115f,.135f},mid{.030f,.036f,.100f},top{.010f,.010f,.036f};float y=v*24000-2600;
            V c=mix(mix(low,mid,ss(0,5200,y)),top,ss(4200,15000,y));return Vertex(V{15000*sinf(a),y,3000-15000*cosf(a)},Paint(c*(.15f*dusk+1.0f*on),LAMP,.9f),Q{},Z);});
        for(int k=0;k<12;k++){float y=3500+k*(620.f+k*150),R=3300+k*760.f;int n=30;
            for(int i=0;i<n;i++){float a=(i/float(n-1)-.5f)*2.3f;bulb(g,V{R*sinf(a),y+420*cosf(a*1.35f),-300-R*cosf(a)*1.05f},24+5.f*k,on*chase(i+k*2,t,1.f)*powf(.90f,float(k)),k%3==0?V{1.f,.70f,.34f}:k%3==1?V{1.f,.42f,.30f}:V{.42f,.86f,.92f});}
        }
        Dice d{2024};d();
        for(int i=0;i<1300;i++){float a=(d()-.5f)*2.4f,R=11500+2600*d(),h=-1200+21000*powf(d(),1.2f);V p{R*sinf(a),h,3000-R*cosf(a)};float r=8+17*powf(d(),4.f),tw=.72f+.28f*sinf(t*(1.2f+d()*2)+d()*tau),hue=d();
            g.oval(p,{r,r,r},Paint(mix(V{1.f,.90f,.74f},V{.78f,.88f,1.f},hue)*(.02f*dusk+2.1f*on*tw*(.4f+.6f*hue)),LAMP,.3f),6,4);}
    }

    // ---------------------------------------------------------------- the furniture
    void podium(Mesh& g,float t)const{
        Frame f=Frame{PODIUM}.turn(Y,PODIUM_YAW);Scope s(g,f);
        Paint shell(0xe8622c,ENAMEL,.34f),cream(0xf3e6c8,MATTE,.3f),gold(0xd9a441,BRASS,.28f);
        // A drum front in three stepped tiers, a shelf, and a name in lights.
        auto tier=[&](float y0,float y1,float r,float d,Paint p){g.patch(48,4,[&](float u,float v){float a=mix(-1.45f,1.45f,u);return Vertex(V{r*sinf(a),mix(y0,y1,v),d*cosf(a)-120},p,Q{});});};
        tier(0,70,480,300,cream);tier(70,690,440,260,shell);tier(690,800,500,320,cream);
        for(float y:{72.f,690.f,800.f})g.tube(48,8,[&](float u){float a=mix(-1.45f,1.45f,u);float r=y<100?452:y<700?452:502,d=y<100?272:y<700?272:322;return four(V{r*sinf(a),y,d*cosf(a)-120},8);},gold);
        g.patch(40,6,[&](float u,float v){float a=mix(-1.45f,1.45f,u);return Vertex(V{500*v*sinf(a),803,320*v*cosf(a)-120},cream,Q{},Y);});
        for(int i=0;i<9;i++){float a=mix(-1.15f,1.15f,i/8.f);bulb(g,V{440*sinf(a),128,260*cosf(a)-114},17,chase(i,t,ss(SHOWTIME,SHOWTIME+.3f,t)*mix(1.f,.12f,night(t))));}
        const bool all=t>JOIN+1.45f;
        float flip=ss(JOIN+1.45f,JOIN+1.9f,t);(void)flip;
        art.glow(g,all?art.humanity:art.nameplate,Frame{{0,500,166}},.94f,.80f,30,0x3a1c10);
        art.glow(g,all?art.blank:art.zero,Frame{{0,205,168}},1.06f,.85f,30,0x3a1c10);
        // The answer lamp on its pole.
        if(!all)g.rod({455,800,-150},{455,1190,-150},9,gold,12);
        float say=0;for(P w:{P{PFFT+.55f,BUZZ1+.5f},P{PEEP+.1f,DING2+.2f},P{COPYING+.9f,OUTSIDE+.5f}})say=std::max(say,ss(w.x,w.x+.05f,t)*(1-ss(w.y,w.y+.4f,t)));
        if(!all)art.glow(g,art.no,Frame{{455,1180,-150}}.turn(Y,.10f),.90f,.05f+1.15f*say,44,0x3a1c10);else art.glow(g,art.no,Frame{{455,-3000,-60}},.90f,0,44);
        // A round red button.
        float push=0;for(float at:{PFFT+.52f,PEEP+.05f,COPYING+.86f,SOIL-.06f,SUN-.06f})push=std::max(push,bell((t-at)/.07f));
        Craft(g).box({BUTTON.x,(803+BUTTON.y-14)*.5f,BUTTON.z},{190,BUTTON.y-14-803,170},16,cream,3);g.tube(4,36,[&](float u){return four(V{BUTTON.x,BUTTON.y-16+u*10,BUTTON.z},74);},gold);g.patch(36,3,[&](float u,float v){float a=u*tau;return Vertex(V{BUTTON.x+74*v*sinf(a),BUTTON.y-6,BUTTON.z+74*v*cosf(a)},gold,Q{},Y);},true);
        g.oval({BUTTON.x,BUTTON.y-14*push,BUTTON.z},{62,38,62},Paint(0xd2332c,ENAMEL,.16f),30,14);
    }
    void corner(Mesh& g,float t)const{
        Paint chrome(0xd8d6d0,STEEL,.2f),black(0x1b1a20,ENAMEL,.35f),gold(0xd9a441,BRASS,.24f);
        {   // the ribbon microphone
            Scope s(g,Frame{MIC});
            Craft(g).spin({0,0,0},{Pair{0,26},Pair{40,26},Pair{130,14},Pair{150,4},Pair{150,0}},black,40);
            g.rod({0,20,0},{0,1010,0},11,chrome,16);g.rod({0,560,0},{0,640,0},17,chrome,16);
            Scope head(g,Frame{{0,1086,0}}.turn(X,-.10f));
            for(int s2:{-1,1})g.curve({Q{0,-78,0,8},Q{s2*62.f,-60,0,8},Q{s2*66.f,0,0,8},Q{s2*60.f,14,0,10}},chrome,18,10);
            g.patch(40,30,[&](float u,float v){float a=u*tau,y=(v-.5f)*170;float r=root(1-powf(fabsf(2*v-1),5.f));
                float rib=.72f+.28f*cosf(v*pi*22);return Vertex(V{46*r*sinf(a),y,32*r*cosf(a)},Paint(V{.62f,.60f,.57f}*rib,STEEL,.34f),Q{});},true,-1);
            for(float y:{-46.f,0.f,46.f})g.tube(40,8,[&](float u){float a=u*tau;float r=root(1-powf(fabsf(y/85),5.f));return four(V{48*r*sinf(a),y,34*r*cosf(a)},4.2f);},chrome);
            g.patch(6,4,[&](float u,float v){return Vertex(V{(u-.5f)*64,(v-.5f)*24,36.f},Paint(0xc22f2a,ENAMEL,.3f),Q{},Z);});
        }
        {   // the bell on its stand
            Scope s(g,Frame{BELL});
            Craft(g).spin({0,0,0},{Pair{0,24},Pair{60,24},Pair{150,10},Pair{160,0}},gold,40);
            g.tube(30,18,[&](float u){float r=24+11*bell((u-.25f)/.06f)+16*ss(.9f,1,u);return four(V{0,mix(20.f,640.f,u),0},r);},Paint(0x8a3a24,WOOD,.35f));
            float ring=0;for(float at:rings())if(t>at)ring+=expf(-(t-at)*5)*sinf((t-at)*52);
            Scope tilt(g,Frame{{0,650,0}}.turn(Z,.05f*ring));
            Craft(g).spin({0,0,0},{Pair{128,0},Pair{126,16},Pair{112,58},Pair{84,94},Pair{44,116},Pair{0,122}},gold,48);
            g.oval({0,130-7*tap(t),0},{17,16,17},Paint(0xc22f2a,ENAMEL,.2f),18,12);
        }
        // The stagehand's crate.
        Craft(g).box(CRATE,{430,280,380},9,Paint(0xb07f45,WOOD,.6f));
        art.flat(g,art.crate,Frame{{CRATE.x,6,CRATE.z+192}},.93f,4);
    }
    vector<float> rings()const{vector<float> v;for(float from:{CH1,65.f,CH2+1,FINAL+1}){float a=t0("ding",from);v.push_back(a);v.push_back(t0("ding",a+.05f));}return v;}
    float tap(float t)const{float p=0;for(float at:rings())p=std::max(p,bell((t-at)/.045f));return p;}

    // Two studio cameras between us and the set, black against it.
    static void camera(Mesh& g,Frame at,float t,bool live){
        Scope s(g,at);Paint body(0x2b3338,ENAMEL,.42f),dark(0x141519,ENAMEL,.5f),chrome(0xa9a7a2,STEEL,.3f);
        Craft c(g);
        c.box({0,1330,0},{360,420,760},34,body,2);c.box({0,1590,60},{250,130,420},24,body.tint(.8f),2);
        for(int k=0;k<3;k++){float a=k*tau/3+.5f;g.tube(2,24,[&](float u){return four(V{95*sinf(a),1330+95*cosf(a),-380-u*(k==0?190.f:120.f)},k==0?64.f:50.f);},dark);}
        g.rod({0,0,0},{0,1120,0},70,chrome,24);c.box({0,80,0},{560,130,560},40,dark,2);
        for(int i=0;i<3;i++){float a=i*tau/3;g.oval({260*sinf(a),46,260*cosf(a)},{44,44,44},dark,16,10);}
        g.tube(40,10,[&](float u){float a=u*tau;return four(V{330*sinf(a),1080,330*cosf(a)},11);},chrome);
        for(int k=0;k<4;k++){float a=k*pi*.5f;g.rod({70*sinf(a),1080,70*cosf(a)},{330*sinf(a),1080,330*cosf(a)},7,chrome,8);}
        g.oval({0,1690,240},{24,24,24},Paint(V{1.f,.12f,.07f}*(live?2.2f:.08f),LAMP,.3f),14,10);
        (void)t;
    }
    // The audience: heads and shoulders in the dark, hands up when it's their line.
    void house(Mesh& g,float t)const{
        Dice d{311};d();float b=S.beat(t);
        float up=0;for(P w:{P{t0("hostess!")+.1f,19.2f},P{TOO-.2f,OOH1+1.9f},P{OOH2-.1f,OOH2+2},P{FLOOR-.2f,FINAL-.2f},P{t0("don't",165),REMEMBER-.4f}})up=std::max(up,ss(w.x,w.x+.3f,t)*(1-ss(w.y,w.y+.5f,t)));
        for(int row=0;row<2;row++)for(int i=-6;i<=6;i++){
            float r1=d(),r2=d(),r3=d(),r4=d();
            V p{i*500.f+(row?250:0)+70*(r1-.5f),-110.f+95*row+80*(r2-.5f)+10*up*sinf(pi*b+r4*tau),3150+row*650.f};
            Paint k(V{.016f,.022f,.028f}*(1+.6f*r3),MATTE,.9f);Scope at(g,Frame{p}.turn(Z,.04f*sinf(pi*.5f*b+r1*7)));
            g.oval({0,0,0},{92,116,104},k,22,14);
            if(int(r2*3)==0)g.oval({0,58,20},{112,96,112},k,20,12);          // a bouffant
            else if(int(r2*3)==1)g.oval({0,40,8},{99,86,108},k,18,10);
            g.oval({0,-270,0},{240,180,140},k,26,14);
            for(int s:{-1,1}){float lift=up*(.55f+.45f*r4);V sh{s*200.f,-230,0},hand=mix(V{s*250.f,-460,-120},V{s*(120.f+90*r1),190+130*r3+26*sinf(tau*b+r2*9)*up,-60},lift);
                V e=mix(sh,hand,.5f)+V{s*90.f,-40,0};g.curve({four(sh,54),four(e,44),four(hand,30)},k,14,10);g.oval(hand+Y*40,{34,52,22},k,14,10);}
        }
    }

    // A board let down on two wires beside the players, and drawn up again.
    void lowered(Mesh& g,int which,V at,float mm,float in,float out,float t,float yaw=0)const{
        if(t<in-.02f||t>out+.55f)return;
        float y=(1-enter(t,in,.42f,.14f))*2300+2600*leave(t,out,.5f);const auto& q=art.pieces[which];
        Scope s(g,Frame{at+Y*y}.turn(Y,yaw));
        art.flat(g,which,Frame{},mm,26);Craft(g).box({0,q.h*mm*.5f,-22},{q.w*mm+36,q.h*mm+36,26},12,Paint(0xd9a441,BRASS,.32f),2);
        for(int k:{-1,1})g.rod({k*q.w*mm*.38f,q.h*mm+10,-20},{k*q.w*mm*.38f,4200,-20},4,Paint(0x1b1a20),6);
    }

    // ---------------------------------------------------------------- the floor: proof laid down brick by brick
    // Each plaque drops in over its exhibit, hangs to be read, then lays itself as the next brick at the front.
    struct Proof {float in,lay;V hang;};
    vector<Proof> proofs()const{return {{HUMANS+1.62f,FACTS+1.0f,{40,1290,240}},{TOO-.06f,OOH1+1.2f,{0,1420,300}},{OOH2-.35f,BONUS+.30f,{0,1420,300}},{SPINS+3.2f,BACK-.55f,{760,1480,240}},{LIFE+.5f,FLOOR-.95f,{0,1700,300}}};}
    float rise(float t)const{return 240*smooth(sat((t-FLOOR+.12f)/.55f));}         // the floor comes up under them
    V slot(int i)const{return {(i-2)*(BRICK_W+26),-BRICK_H-22,BRICK_Z+44};}
    void bricks(Mesh& g,float t)const{
        auto p=proofs();const float mm=BRICK_W/900;
        float up=rise(t);
        for(int i=0;i<5;i++){
            const Proof& q=p[i];
            if(t<q.in-.02f){g.f.o.y-=0;art.glow(g,art.plaque[i],Frame{{0,-4000,0}},mm,0,60,0x5a3a14);continue;}
            float drop=t<=q.in?4.f:1-enter(t,q.in,.42f,.20f),lay=smooth(sat((t-q.lay)/.72f));
            V a=q.hang+Y*(drop*3700),b=slot(i)+Y*up;
            V at=mix(a,b,lay)+Y*(260*sinf(pi*lay));
            float big=mix(1.22f,1.f,lay),land=bell((t-q.lay-.76f)/.05f);
            float glow_=.80f+.5f*expf(-std::max(0.f,t-q.in-.4f)*2)+.7f*land;
            if(t>FLOOR)glow_=.92f+.35f*(.5f+.5f*sinf(pi*S.beat(t)+i*1.2f))*(1-ss(REMEMBER,REMEMBER+1,t));
            if(t>EVERY-.1f)glow_=.35f+.9f*ss(EVERY+i*.42f,EVERY+.2f+i*.42f,t)-.72f*ss(JOIN,JOIN+1.6f,t);
            art.glow(g,art.plaque[i],Frame{at-Y*(6*land)}.turn(X,-tau*0*lay),mm*big,glow_,60,0x5a3a14);
            for(int s:{-1,1})g.rod(at+V{s*300.f*big,250*big,0},at+V{s*300.f*big,lay>.01f?250*big+2:4600,0},3.2f,Paint(0x1b1a20),6);
        }
        // The deck behind them is laid with the same plaques, waxed.
        if(t>FLOOR-.3f){
            const float pitch=BRICK_W+26,row=430,fade=mix(1.f,.45f,ss(JOIN,JOIN+1.6f,t));
            const float laid=5*ss(FLOOR-.30f,FLOOR+.14f,t),deep=std::max(40.f,laid*422); // rows down so far: it runs back from the plaques at the front
            Craft(g).box({0,up-150,BRICK_Z+5-deep*.5f},{5*pitch+30,280,deep},10,Paint(0x4a3314,ENAMEL,.3f));
            size_t from=g.v.size();
            for(int i=0;i<5;i++)for(int j=0;j<5;j++){const auto& q=art.pieces[art.plaque[(i+j*2)%5]];
                g.patch(6,4,[&](float u,float v){return Vertex(V{(i-2)*pitch+(u-.5f)*BRICK_W,up+3,BRICK_Z+34-std::min(j*1.f,laid)*row-(v*sat(laid-j)*(row-16))},Paint(V{1,1,1}*(.62f*fade),PRINT,.24f),art.uv(q,P{2+u*(q.w-4),2+v*sat(laid-j)*(q.h-4)}),Y);});}
            for(size_t i=from;i<g.v.size();i++)g.v[i].n.w=.24f;
            float beat=.8f+.5f*(.5f+.5f*sinf(pi*S.beat(t)));beat*=mix(1.f,.25f,ss(REMEMBER,REMEMBER+1,t));
            for(int i=0;i<=5;i++)g.patch(2,8,[&](float u,float v){return Vertex(V{(i-2.5f)*pitch+(u-.5f)*16,up+3.5f,BRICK_Z+40-v*laid*row},Paint(V{1.f,.72f,.30f}*beat,LAMP),Q{},Y);});
            for(int j=0;j<=5;j++)g.patch(16,2,[&](float u,float v){return Vertex(V{(u-.5f)*5*pitch,up+3.5f,BRICK_Z+42-std::min(j*1.f,laid)*row+(v-.5f)*-12},Paint(V{1.f,.72f,.30f}*beat,LAMP),Q{},Y);});
        }
    }

    // ---------------------------------------------------------------- the revolve
    struct Turn {float at,to;};   // half turns: card, exhibit, card, exhibit...
    float angle(float t)const{
        // 0 shows a card, pi shows the exhibit behind it.
        float a=0;
        struct Go {float at,dur,halves;};
        for(Go q:{Go{PLEASE+.75f,1.25f,1},Go{17.6f,1.2f,1},Go{Q1-.15f,.72f,2},Go{PHONE-.62f,.80f,1},Go{FACT+.9f,1.0f,1},Go{RIP-.62f,.80f,1},Go{CH2-.95f,.85f,1},Go{Q3-.15f,.72f,2},
                  Go{SMALLEST-.42f,.80f,1},Go{OOH2+.9f,.9f,1},Go{TREE-.62f,.80f,1},Go{BACK-1.0f,.9f,1},Go{BACK-.05f,.9f,1},Go{FLOOR-1.95f,.8f,1}})
            a+=q.halves*pi*smooth(sat((t-q.at)/q.dur));
        return a;
    }
    // Which card the revolve shows: a sunburst behind the Hostess, or the question's number.
    int card(float t)const{return t<Q1+.2f?4:t<54?0:t<RIP+.4f?1:t<Q3+.2f?4:t<SMALLEST+.2f?2:t<TREE+.3f?3:4;}
    static constexpr unsigned SATIN=0x7c4f76;           // the quilted wall behind every exhibit
    void revolve(Mesh& g,float t)const{
        float a=angle(t);
        Paint edge(0xd9572b,MATTE,.35f),gold(0xd9a441,BRASS,.28f),top(0x1d5f69,ENAMEL,.30f);
        Scope s(g,Frame{{0,0,REVOLVE}});
        g.patch(90,3,[&](float u,float v){float q=u*tau;return Vertex(V{1180*sinf(q),v*(DECK-8),1180*cosf(q)},edge);},true);
        for(int i=0;i<44;i++){float q=i*tau/44;bulb(g,V{1184*sinf(q),70,1184*cosf(q)},19,chase(i,t,ss(SHOWTIME,SHOWTIME+.3f,t)*mix(1.f,.06f,night(t))));}
        g.tube(90,8,[&](float u){float q=u*tau;return four(V{1180*sinf(q),DECK-8,1180*cosf(q)},9);},gold);
        Scope r(g,Frame{}.turn(Y,a));
        g.patch(60,8,[&](float u,float v){float q=u*tau;float ring=.8f+.35f*(int(v*8)&1);return Vertex(V{1176*v*sinf(q),DECK,1176*v*cosf(q)},top.tint(ring),Q{},Y);},true);
        // The wall across the middle: a card on one side, quilted satin behind the exhibit on the other.
        Craft c(g);
        c.box({0,DECK+830,0},{2140,1660,70},30,Paint(0xecd6a2,MATTE,.32f),2);
        const float mm=1.98f;
        art.flat(g,art.number[card(t)],Frame{{0,DECK+96,40}},mm,8);
        for(int i=0;i<26;i++){float q=i*tau/26;bulb(g,V{1000*copysignf(powf(fabsf(cosf(q)),.34f),cosf(q)),DECK+830+770*copysignf(powf(fabsf(sinf(q)),.34f),sinf(q)),46},19,chase(i,t,mix(1.f,.06f,night(t))*ss(SHOWTIME,SHOWTIME+.3f,t)));}
        g.patch(60,44,[&](float u,float v){float x=(u-.5f)*2020,y=DECK+60+v*1540;float qx=fabsf(sinf((x+y)*.0105f)),qy=fabsf(sinf((x-y)*.0105f));
            return Vertex(V{x,y,-38-34*powf(qx*qy,.5f)},Paint(SATIN,VELVET,.42f),Q{x,y,2,0});},false,-1);
    }
    // The exhibit's own frame: it faces the house when the revolve shows its back. Out of sight, it's below the floor.
    Frame plinth(float t)const{return Frame{{0,DECK,REVOLVE}}.turn(Y,angle(t)+pi).offset({0,0,420});}
    // How squarely it faces the house (0..1): its lamp comes up and goes down with the turn.
    float facing(float t)const{return ss(.10f,.90f,.5f-.5f*cosf(angle(t)));}
    bool shown(float t)const{float a=fmodf(angle(t),tau);return a>.05f&&a<tau-.05f;}

    // ---------------------------------------------------------------- one: the light that tells
    float work(float t)const{ // how hard the phone is working on its code, as a flicker of the speaker's light
        float k=t*17;int i=int(floorf(k));auto bit=[](int n){return float((n*2654435761u>>7&7)>3);};
        return mix(bit(i),bit(i+1),ss(.72f,1.f,k-i));
    }
    static void handset(Mesh& g,const QuizArt& art,int face,Frame at,float mm,float bright){
        Scope s(g,at);const float w=420*mm,h=840*mm;
        Craft(g).box({0,h*.5f,-22*mm*2},{w+22*mm,h+22*mm,60*mm},24*mm,Paint(0x8d9298,STEEL,.28f),3);
        const auto& q=art.pieces[face];
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*w,v*h,-13*mm+2},Paint(V{1,1,1},DISPLAY,.3f),Q{(q.x+2+u*(q.w-4))/Studio::PAGE,(q.y+2+v*(q.h-4))/Studio::PAGE,float(q.layer),bright},Z);});
    }
    V led(float t)const{return plinth(t).at({120,745,310});}
    void lightExhibit(Mesh& g,float t)const{
        Frame f=plinth(t);Scope s(g,f);
        Paint wood(0x9a5b32,WOOD,.4f),gold(0xd9a441,BRASS,.28f),dark(0x211d22,ENAMEL,.4f);
        const float at=PHONE;
        // The phone on its stand, left; its cable; the speaker, centre; the second phone on a tripod, right.
        const bool solved=t>HUMANS+.35f;
        handset(g,art,solved&&false?art.code:art.lock,Frame{{-640,150,40}}.turn(Y,.20f).turn(X,-.10f),.86f,.95f);
        Craft c(g);c.box({-640,75,20},{330,150,220},14,gold,2);
        c.box({120,500,60},{560,860,420},36,wood,3);
        g.patch(30,30,[&](float u,float v){float x=(u-.5f)*470,y=(v-.5f)*560;float weave=.85f+.15f*sinf(x*.42f)*sinf(y*.42f);return Vertex(V{120+x,400+y,272+3*sinf(pi*u)*sinf(pi*v)},Paint(V{.30f,.24f,.17f}*weave,CLOTH,.9f),Q{x,y,0,0});});
        for(int s2:{-1,1}){g.rod({120+s2*235.f,120,275},{120+s2*235.f,680,275},6,gold,8);g.rod({-115,400+s2*280.f,275},{355,400+s2*280.f,275},6,gold,8);}
        g.patch(4,4,[&](float u,float v){return Vertex(V{120+(u-.5f)*470,720+(v-.5f)*150+20,273},Paint(0x2b2422,ENAMEL,.35f),Q{},Z);});
        for(int k:{-1,1}){float a=.4f;g.rod({120+k*165.f,745,272},{120+k*165.f,745,300},25,gold,24);g.rod({120+k*165.f+16*sinf(a),745+16*cosf(a),302},{120+k*165.f,745,302},3,dark,8);}
        // The power light, the size of a door knob, and its flicker.
        float on=ss(at+1.9f,at+2.1f,t);float busy=ss(FILM-.1f,FILM+.2f,t);
        float k=on*(1.7f+busy*2.6f*(work(t)-.5f));
        g.rod({120,745,272},{120,745,292},44,gold,28);
        g.oval({120,745,296},{33,33,24},Paint(V{1.f,.16f,.07f}*(.10f+std::max(0.f,k)),LAMP,.2f),26,16);
        // Cable from the phone to the speaker, pulsing with the work.
        float plug=ss(at+.55f,at+1.05f,t);
        vector<Q> way={Q{-640,120,130,13},Q{-560,30,260,13},Q{-380,14,330,13},Q{-240,60,200,13},Q{-160,200,120,13}};
        g.curve(way,Paint(0xf4b83e,ENAMEL,.35f),60,12);
        if(plug>0)for(int i=0;i<5;i++){float u=fmodf(t*.9f+i*.2f,1.f);V p=spline(way,u).xyz;g.oval(p,{21,21,21},Paint(V{1.f,.55f,.2f}*(plug*busy*1.6f*work(t+u)+.05f),LAMP,.3f),12,8);}
        // The camera phone, filming only the light.
        float in=enter(t,FILM-.12f,.5f,.1f);V eye{800,560+(in>0?(1-in)*2200:9000),560};
        Frame cam=Frame{eye}.turn(Y,-.62f);
        handset(g,art,solved?art.code:art.labelCamera,cam*Frame{{0,-170,0}},.62f,1.0f);
        for(int k2=0;k2<3;k2++){float a=k2*tau/3+.4f;g.rod(eye-Y*190,V{eye.x+190*sinf(a),mix(2400.f,2.f,in),eye.z+150*cosf(a)},9,dark,8);}
        // A dotted line of sight between them, while it films.
        float line=ss(FILM+.25f,FILM+.9f,t)*(1-ss(PFFT-.2f,PFFT,t))+ss(BUZZ1+.2f,BUZZ1+.5f,t);
        V a{120,745,330},b=eye+V{-70,60,10};
        for(int i=1;i<14;i++){float u=i/14.f;V p=mix(a,b,u);float run=fmodf(t*2.4f-i*.21f+40,1.f);g.oval(line>.01f?p:V{0,-6000,0},{9,9,9},Paint(V{1.f,.36f,.16f}*(line*(.35f+1.6f*bell((run-.5f)/.2f)*(.4f+work(t)))),LAMP,.3f),10,6);}
        // Names, each on its own word.
        auto name=[&](int which,V p,float when,float mm){float e=enter(t,when,.32f,.25f);art.flat(g,which,Frame{p+Y*((1-e)*-1500)}.turn(X,-.06f),mm,14);};
        name(art.labelPhone,V{-640,900,60},t0("phone",PHONE)-.1f,.80f);
        name(art.labelSpeaker,V{120,980,60},t0("speaker",PHONE)-.1f,.80f);
        name(art.labelLight,V{120,585,320},t0("power",PHONE)-.1f,.62f);
    }

    // ---------------------------------------------------------------- two: the gutted computer
    static constexpr float SEAL_T=.35f;
    float part(int i)const{const char* w[4]={"wifi","mics","speakers","drive"};return t0(w[i],RIP);}
    V rack()const{return {-170,0,120};} // the case, on the plinth
    // How far up something waiting to be let down hangs: out of the 9:16 picture too, which shows the lights and the dark above them.
    static float aloft(float in,float from){return in>0?(1-in)*from:9000;}
    void computerExhibit(Mesh& g,float t)const{
        Frame f=plinth(t);Scope s(g,f);Craft c(g);
        Paint shell(0xdccfae,MATTE,.42f),dark(0x1b2026,ENAMEL,.45f),gold(0xd9a441,BRASS,.28f),board(0x1f6a4a,ENAMEL,.4f);
        const V o=rack();const float W=980,H=900,D=360;
        // An open case: back, sides, top and base, so the inside is a stage of its own.
        c.box(o+V{0,30,0},{W,60,D},12,shell,2);c.box(o+V{0,H-30,0},{W,60,D},12,shell,2);
        for(int k:{-1,1})c.box(o+V{k*(W*.5f-28),H*.5f,0},{56,H,D},12,shell,2);
        c.box(o+V{0,H*.5f,-D*.5f+14},{W-60,H-60,28},6,dark);
        c.box(o+V{0,H*.5f,-D*.5f+36},{W-150,H-170,16},6,board);
        // Tracks on the board.
        for(int i=0;i<9;i++)g.rod(o+V{-370+i*92.f,150,-D*.5f+47},o+V{-370+i*92.f,H-150,-D*.5f+47},3.4f,gold,6);
        // The mind: a warm lattice breathing in the middle. It isn't a face.
        float wake=ss(INSIDE-.1f,INSIDE+.5f,t),try_=ss(INSIDE+1.2f,INSIDE+1.6f,t);
        for(int i=0;i<60;i++){float a=i*2.399963f,y=1-2*(i+.5f)/60,r=root(1-y*y);V p=V{r*cosf(a+t*.35f),y,r*sinf(a+t*.35f)}*(92+9*sinf(t*2.3f+i));
            g.oval(o+V{-20,H*.52f,20}+p,{11,11,11},Paint(V{.38f,.86f,1.f}*(.42f+.95f*wake*(.55f+.45f*sinf(t*5+i*1.3f))),LAMP,.3f),10,6);}
        // Memory chips in a row, played like a piano in the answer.
        const float play=DING2+.9f;
        for(int i=0;i<8;i++){
            float x=-364+i*104.f,hit=0;
            if(t>play){float b=S.beat(t)*2;int n=int(floorf(b));int which=(n*5+(n/4)*3)%8;if(which==i)hit=expf(-(b-n)*1.7f);}
            c.box(o+V{x,170,30},{84,150,34},8,dark,2);
            for(int k=0;k<5;k++)g.rod(o+V{x-30+k*15.f,88,32},o+V{x-30+k*15.f,104,32},4,gold,6);
            g.patch(2,2,[&](float u,float v){return Vertex(o+V{x+(u-.5f)*56,170+(v-.5f)*110,48},Paint(V{1.f,.66f,.22f}*(.10f+2.4f*hit+.35f*ss(play-.3f,play,t)),LAMP),Q{},Z);});
        }
        // Four parts that come out, each on its word, and fly to the bin.
        const V home[4]={{-350,H-40,60},{330,H-190,80},{-330,H*.47f,80},{318,H*.45f,80}};
        for(int i=0;i<4;i++){
            float at=part(i),u=(t-at)/.95f;V p=o+home[i];float spin=0;
            V bin{960,170,150};
            if(u>0){float w=sat(u);p=mix(p,bin+V{(i-1.5f)*70,60+i*40.f,0},w)+Y*(760*4*w*(1-w)*.62f);spin=w*(4.2f+i);}
            Scope q(g,Frame{p}.turn(Z,-spin).turn(X,spin*.4f));
            if(i==0){c.box({0,0,0},{190,40,120},10,dark,2);for(int k:{-1,1})g.rod({k*66.f,10,0},{k*84.f,250,0},11,dark,12);}
            if(i==1){g.oval({0,40,0},{54,66,54},Paint(0x9da3a6,STEEL,.35f),24,16);g.rod({0,-10,0},{0,-90,0},22,dark,16);}
            if(i==2){g.rod({0,0,-34},{0,0,20},112,dark,36);g.patch(30,6,[&](float a,float v){float r=100*v;return Vertex(V{r*sinf(a*tau),r*cosf(a*tau),26-34*(1-v)},Paint(0x4b4650,CLOTH,.8f));},true,-1);g.oval({0,0,4},{34,34,18},gold,18,10);}
            if(i==3){c.box({0,0,0},{250,170,60},10,Paint(0xa9adb0,STEEL,.3f),2);g.rod({-30,8,31},{-30,8,38},66,Paint(0xe5e6e4,STEEL,.15f),36);g.rod({86,-44,42},{-6,-2,44},7,gold,10);}
        }
        const V tagAt[4]={{-300,H+60,130},{330,H+60,130},{-420,H*.36f,250},{330,H*.36f,250}};
        for(int i=0;i<4;i++){float e=enter(t,part(i)-.10f,.22f,.3f)*(1-ss(part(i)+.85f,part(i)+1.05f,t));art.flat(g,art.parts[i],Frame{e>0?o+tagAt[i]:V{0,-7000,0}}.turn(Z,(i&1?-.05f:.05f)),.92f*std::max(.05f,e),12);}
        {float e=enter(t,RIP-.35f,.35f,.2f)*(1-ss(PEEP-.5f,PEEP-.35f,t));art.flat(g,art.labelMind,Frame{e>0?o+V{-20,H*.52f+128,150}:V{0,-7000,0}},.58f*std::max(.05f,e),10);}
        // The bin.
        g.patch(40,8,[&](float u,float v){float a=u*tau,r=mix(150.f,200.f,v);return Vertex(V{960+r*sinf(a),v*380,150+r*cosf(a)*.8f},Paint(0x8f979a,STEEL,.35f));},true);
        g.patch(40,8,[&](float u,float v){float a=u*tau,r=mix(146.f,196.f,v);return Vertex(V{960+r*sinf(a),10+v*370,150+r*cosf(a)*.8f},Paint(0x3f464a,STEEL,.5f));},true,-1);
        g.tube(40,8,[&](float u){float a=u*tau;return four(V{960+200*sinf(a),380,150+160*cosf(a)},9);},gold);
        // The lid: SEALED. It lifts for the answer.
        float shut=enter(t,PEEP-.30f,.42f,.12f),off=ss(DING2+.15f,DING2+.75f,t);
        {float y=aloft(shut,3900)+off*9000;
            c.box(o+V{0,H*.5f+y,D*.5f+24},{W+8,H+8,34},10,shell.tint(.92f),2);
            art.flat(g,art.sealed,Frame{o+V{0,H*.44f+y,D*.5f+50}}.turn(Z,.055f),1.14f,6);
            for(int k:{-1,1})for(int j:{-1,1})g.rod(o+V{k*430.f,H*.5f+j*390.f+y,D*.5f+38},o+V{k*430.f,H*.5f+j*390.f+y,D*.5f+52},17,gold,16);}
        // Radio leaves the chips in rings; the phone nearby catches it.
        float sing=ss(HUM-.25f,HUM+.1f,t);
        const V from=o+V{0,190,90},ear{560,430,330};
        for(int i=0;i<6;i++){float u=fmodf((t-HUM)*.62f+i/6.f+8,1.f);float r=60+u*980;float k=sing*(1-u)*bell((u-.35f)/.5f);
            g.tube(60,6,[&](float v){float a=(v-.5f)*1.9f+.38f;return four((sing>.01f?from:V{0,-9000,0})+V{r*sinf(a+.5f),r*cosf(a+.5f)*.72f,60+70*u},5+3*(1-u));},Paint(V{1.f,.70f,.26f}*(.02f+2.2f*k),LAMP,.3f));}
        float arrive=ss(HUM+.55f,HUM+.75f,t);
        handset(g,art,arrive>.5f?art.hello:art.nophone,Frame{ear+V{0,-330+(1-enter(t,DING2+.35f,.5f,.12f))*-2600+10*arrive*sinf(t*60)*expf(-(t-HUM-.6f)*4),0}}.turn(Y,-.22f),.74f,.55f+.55f*arrive);
        art.flat(g,art.chips,Frame{o+V{0,262,150}+Y*((1-enter(t,t0("memory",65)-.1f,.32f,.25f))*-1800)},.62f,12);
        (void)try_;
    }

    // ---------------------------------------------------------------- three: the smallest factory
    void window(Mesh& g,float t)const;
    static void grass(Mesh& g,V o,float h,float t,float glow){
        // One blade: folded along its rib, leaning over at the tip.
        auto way=[&](float u){float s=.05f*sinf(t*1.1f);return o+V{h*(.05f*u+.34f*u*u*u+s*u*u),h*(u-.16f*u*u*u),h*.10f*u*u};};
        for(int side:{-1,1})g.patch(14,60,[&](float u,float v){
            V p=way(v),q=way(std::min(1.f,v+.01f)),r=way(std::max(0.f,v-.01f)),run=unit(q-r),across=unit(cross(Z,run),X);
            float w=h*.044f*powf(sat(1-v),.62f)*(.72f+.28f*sat(v*5)),x=2*u-1;
            float vein=.86f+.14f*cosf(x*22);V c=mix(V{.12f,.32f,.07f},V{.36f,.55f,.14f},.35f+.65f*v)*vein;
            return Vertex(p+across*(x*w)+Z*(-.42f*w*(1-fabsf(x))*1.f+side*1.2f),Paint(c*(1+.5f*glow),LEAF,.5f),Q{x,v,0,0});
        },false,float(-side));
    }
    // The algae cell on the big screen: a green ball that pinches and becomes two, then four.
    void cells(Mesh& g,Frame at,float t)const{
        Scope s(g,at);
        float u=sat((t-ALGAE-1.55f)/1.35f),u2=sat((t-ALGAE-3.15f)/1.15f);
        auto cell=[&](V c,float r,float k){
            g.oval(c,{r,r,r*.62f},Paint(V{.30f,.62f,.20f}*(.9f+.3f*k),SKIN,.32f),34,22);
            for(int i=0;i<11;i++){float a=i*2.4f+k*3,q=r*.62f*sqrtf((i+.5f)/11);g.oval(c+V{q*cosf(a),q*sinf(a),r*.50f},{r*.17f,r*.12f,r*.10f},Paint(V{.10f,.42f,.12f},ENAMEL,.35f),12,8);}
            g.oval(c+V{r*.18f,-r*.12f,r*.54f},{r*.20f,r*.20f,r*.12f},Paint(V{.80f,.78f,.36f},ENAMEL,.3f),14,10);
        };
        float d1=smooth(u)*178,d2=smooth(u2)*150;
        float r=mix(176.f,146.f,u),r2=mix(r,122.f,u2);
        for(int a:{-1,1})for(int b:{-1,1})cell(V{a*d1*(1+.0f*u2),b*d2,18.f*(a+2*b)*.12f},r2,a*.3f+b*.5f);
    }
    void factoryExhibit(Mesh& g,float t)const{
        Frame f=plinth(t);Scope s(g,f);Craft c(g);
        Paint gold(0xd9a441,BRASS,.26f),clay(0xb55b38,MATTE,.7f),soilP(0x3a2519,MATTE,.95f),silver(0xdedcd6,STEEL,.16f);
        // A pedestal with a silver dome. Under it: one blade of grass in a flowerpot.
        const V o{-120,0,180};
        Craft(g).spin(o,{Pair{230,0},Pair{230,40},Pair{150,70},Pair{120,130},Pair{112,470},Pair{150,520},Pair{250,540},Pair{250,570},Pair{0,570}},Paint(0xf3e6c8,MATTE,.3f),48);
        Craft(g).spin(o+Y*570,{Pair{0,0},Pair{78,0},Pair{96,120},Pair{108,122},Pair{110,150},Pair{94,152},Pair{92,132},Pair{0,130}},clay,40);
        g.oval(o+Y*702,{92,16,92},soilP,26,10);
        float grow=mix(.34f,1.f,enter(t,OUTSIDE+.45f,.7f,.12f));
        grass(g,o+Y*704,620*grow,t,ss(OUTSIDE,OUTSIDE+.6f,t));
        float off=smooth(sat((t-OUTSIDE+.10f)/.55f));
        {Scope lid(g,Frame{o+V{0,562,0}+V{-900*off,8200*off*off+300*off,0}}.turn(Z,.7f*off));
            g.patch(48,22,[&](float u,float v){float a=u*tau,b=v*pi*.5f;return Vertex(V{205*cosf(b)*sinf(a),12+330*powf(sinf(b),.8f),205*cosf(b)*cosf(a)},silver);},true);
            g.tube(48,8,[&](float u){float a=u*tau;return four(V{208*sinf(a),12,208*cosf(a)},9);},gold);g.oval({0,366,0},{26,28,26},gold,18,12);g.rod({0,336,0},{0,350,0},10,gold,10);}
        const float told=enter(t,t0("blade",OUTSIDE)-.05f,.35f,.22f);
        art.flat(g,art.grassTag,Frame{o+V{-430,860,-60}+Y*(told>0?(1-told)*1700:-9000)}.turn(Y,.06f),.74f,14);
        // The microscope screen, right: a round window on something too small to see.
        float in=enter(t,ALGAE-.18f,.55f,.10f);const V m{640,830+(in>0?(1-in)*2700:9000),60};
        g.tube(60,14,[&](float u){float a=u*tau;return four(m+V{440*sinf(a),440*cosf(a),0},30);},gold);
        g.patch(60,6,[&](float u,float v){float a=u*tau;return Vertex(m+V{432*v*sinf(a),432*v*cosf(a),-10},Paint(V{.62f,.84f,.72f}*(1.15f-.5f*v),LAMP),Q{},Z);},true,-1);
        cells(g,Frame{m+V{0,0,60}},t);
        art.flat(g,art.cell,Frame{m+V{0,-560,60}},.72f,14);
        // The clock beside it runs a few hours while it divides.
        const V k=m+V{-390,330,60};
        g.tube(40,10,[&](float u){float a=u*tau;return four(k+V{128*sinf(a),128*cosf(a),0},10);},gold);
        g.patch(40,3,[&](float u,float v){float a=u*tau;const auto& q=art.pieces[art.clock];P p{210+200*v*sinf(a),210+200*v*cosf(a)};return Vertex(k+V{126*v*sinf(a),126*v*cosf(a),2},Paint(V{1,1,1},PRINT,.6f),art.uv(q,p),Z);},true,-1);
        float hours=(sat((t-ALGAE-1.2f)/3.2f))*tau*4;
        for(int h:{0,1}){float a=h?hours/12:hours,l=h?62:100;g.rod(k+Z*12,k+V{l*sinf(a),l*cosf(a),12},h?8.f:5.f,Paint(0x1d1a22),8);}
    }
    // The skeptic's idea of a factory arrives from the side, much too big for the studio.
    void bigFactory(Mesh& g,float t)const{
        const float ten=t0("ten",COPYING);
        float in=enter(t,ten-.28f,.85f,.05f),out=leave(t,OUTSIDE-.05f,.55f);
        float shake=t>ten?6*sinf(t*31)*expf(-(t-ten-.55f)*3)*(t>ten+.5f):0;
        V o{mix(5200.f,40.f,in)+5200*out,0+shake,-150};
        art.flat(g,art.factory,Frame{o},1.80f,40);
        art.flat(g,art.rulerTag,Frame{o+V{-10,1960,60}},1.42f,14);
    }

    // ---------------------------------------------------------------- the bonus round: a tree out of thin air
    float grown(float t)const{return .06f*ss(TREE-.1f,TREE+.4f,t)+.94f*(.34f*ss(t0("seed",TREE)+.35f,WHERE+.6f,t)+.66f*ss(AIR+.55f,SPINS+3.6f,t));}
    void treeExhibit(Mesh& g,float t)const{
        Frame f=plinth(t);Scope s(g,f);
        const V o{0,0,60};float k=grown(t);
        // Weighing scale: a drum with a dial whose needle climbs.
        Paint gold(0xd9a441,BRASS,.26f),iron(0xc22f2a,ENAMEL,.32f);
        Craft(g).spin(o,{Pair{430,0},Pair{430,30},Pair{390,46},Pair{390,170},Pair{440,190},Pair{440,214},Pair{0,214}},iron,56);
        {V d=o+V{0,108,398};g.oval(d,{88,88,12},gold,48,12);g.oval(d+Z*8,{77,77,7},Paint(0xf3e6c8,MATTE,.4f),48,12);float a=mix(-2.2f,2.2f,k);g.rod(d+Z*18,d+V{58*sinf(a),58*cosf(a),18},5,Paint(0xc22f2a),8);
            for(int i=0;i<9;i++){float q=mix(-2.2f,2.2f,i/8.f);g.rod(d+V{54*sinf(q),54*cosf(q),15},d+V{68*sinf(q),68*cosf(q),12},3.f,Paint(0x1d1a22),6);}}
        g.oval(o+Y*216,{330,34,330},Paint(0x3a2519,MATTE,.95f),40,12);
        const float H=1520*powf(k,.8f)+20,R=84*k+3;
        auto trunk=[&](float u){return o+V{26*sinf(u*3)*k,226+H*.62f*u,0};};
        g.tube(40,26,[&](float u){return four(trunk(u),R*(1.18f-.62f*u)*(1+.5f*bell(u/.07f))*(1+.03f*sinf(u*40)));},Paint(0x7a4b2c,WOOD,.8f));
        Dice d{77};d();
        for(int i=0;i<9;i++){
            float u=.50f+.5f*i/9,a=i*2.4f,l=(300+130*d())*k*(1.25f-u*.5f);V p=trunk(u),q=p+V{l*sinf(a),l*.75f,l*.6f*cosf(a)};
            g.curve({four(p,R*.42f),four(mix(p,q,.5f)-Y*l*.10f,R*.30f),four(q,R*.12f)},Paint(0x7a4b2c,WOOD,.8f),14,10);
for(int j=0;j<14;j++){float b1=d()*tau,b2=acosf(2*d()-1),r=(170+80*d())*powf(k,.7f);V n{sinf(b2)*cosf(b1),cosf(b2)*.8f,sinf(b2)*sinf(b1)*.8f};
                float sz=(78+40*d())*powf(k,.6f);V c=q+n*r*.60f+Y*(9*sinf(t*1.2f+i+j)*k);
                g.oval(c,{sz*.82f,sz*.68f,sz*.68f},Paint(V{.10f,.24f,.07f},LEAF,.8f),10,7);
                // Leaves: folded along the rib, each turned its own way and stirring.
                for(int l_=0;l_<15;l_++){float a=d()*tau,e=acosf(2*d()-1),tone=.70f+.55f*d(),w=d(),L=(74+34*w)*powf(k,.55f);
                    V o2{sinf(e)*cosf(a),cosf(e),sinf(e)*sinf(a)},root_=c+o2*sz*.78f,out=unit(o2+n*.7f+Y*(.15f+.10f*sinf(t*1.7f+j+l_*2.1f))),side=unit(cross(out,V{o2.y,o2.z,o2.x}+V{.01f,.3f,.02f})),up=cross(side,out);
                    V hue=mix(V{.17f,.42f,.08f},V{.50f,.70f,.17f},sat(.5f+.5f*o2.y)*.75f+.25f*w)*tone;
                    for(int f_:{1,-1})g.patch(2,4,[&](float u,float v){float x=2*u-1,h=sinf(pi*powf(v,.8f))*.36f;return Vertex(root_+out*(v*L)+side*(x*h*L)+up*((fabsf(x)*h*.45f-.22f*v*v)*L+f_*.6f),Paint(hue*(1-.18f*(1-fabsf(x))),LEAF,.5f),Q{u,v,0,0});},false,float(f_));}
            }
        }
        // Air: a carbon (dark) held by two oxygens. The leaves keep the carbon and let the oxygen go.
        float flow=ss(AIR+.05f,AIR+.6f,t)*(1-ss(BACK-1.2f,BACK-.6f,t));
        for(int i=0;i<34;i++){
            float r1=d(),r2=d(),r3=d(),r4=d();float u=fmodf((t-AIR)*.42f+i/34.f+30,1.f);
            float side=i&1?1:-1;V start{side*(1500+500*r1),500+1500*r2,260+300*r3},leaf=o+V{side*(120+260*r3),900+480*r4,180+100*r1};
            float go=smooth(sat(u/.52f));V c=mix(start,leaf,go)+Y*(70*sinf(u*9+i));
            float split=ss(.50f,.60f,u);
            V down=mix(leaf,trunk(.5f+.3f*r1)+Z*(R+16),smooth(sat((u-.55f)/.22f)));down=u>.77f?mix(trunk(.5f+.3f*r1)+Z*(R+16),trunk(.03f)+Z*(R+20),smooth(sat((u-.77f)/.23f))):down;
            V atom=u<.55f?c:down;float big=flow*(1-ss(.94f,1.f,u))*sat(u*12);
            V hide=flow>.01f?V{0,0,0}:V{0,-9000,0};
            g.oval(atom+hide,V{33,33,33}*std::max(.02f,big),Paint(0x34323c,MATTE,.30f),16,10);
            for(int e:{-1,1}){V ox=c+V{e*46.f,8,0}*mix(1.f,1+5*split,split)+Y*(620*split*split)+V{e*110.f*split,0,120*split};float ob=flow*(1-ss(.72f,.86f,u))*sat(u*12);
                g.oval(ox+hide,V{28,28,28}*std::max(.02f,ob),Paint(0xff5a48,MATTE,.30f),14,10);}
        }
        const float SUNSET=BACK-1.35f; // hoisted out before the stage turns
        // Sunlight on the leaves is the lamp's job (see the lighting); the sun itself hangs there as a prop.
        float sun=enter(t,SPINS+1.5f,.6f,.1f);
        {V c{-900,1500+aloft(sun,3200)+2600*leave(t,SUNSET,.55f),260};g.oval(c,{150,150,60},Paint(V{1.f,.66f,.20f}*1.9f,LAMP,.3f),36,20);for(int i=0;i<14;i++){float a=i*tau/14+t*.25f;V w{sinf(a),cosf(a),0};g.rod(c+w*180,c+w*(i&1?232.f:266.f),13,Paint(V{1.f,.60f,.18f}*1.5f,LAMP),10);}}
        art.flat(g,art.seed,Frame{o+V{0,300,470}+Y*((1-enter(t,t0("seed",TREE)-.1f,.3f,.25f))*-1300-2600*leave(t,WHERE+.3f,.3f))},.66f,12);
        art.flat(g,art.airTag,Frame{o+V{700,640,420}+Y*((1-enter(t,SPINS-.1f,.4f,.2f))*-1500)}.turn(Y,-.12f),.80f,14);
        {float e=enter(t,AIR+.10f,.38f,.2f);art.flat(g,art.carbon,Frame{V{330,1235,640}+Y*(aloft(e,3300)+3200*leave(t,SPINS+2.7f,.4f))}.turn(Y,-.08f),.70f,14);} // in front of the molecules, so none hides the key
        // Two wrong answers. Once crossed out, each comes off its hook and falls out of the picture, its cross with it.
        for(int i=0;i<2;i++){const float at=i?SUN:SOIL,drop=i?AIR-.28f:SUN-.26f,till=i?AIR-.111f:SUN+.25f;const bool on=t<till;
            const float f=std::max(0.f,t-drop),lean=.05f*(i?-1:1);Frame tag=Frame{V{800,960,420}-Y*(4900*f*f)}.turn(Z,lean+(i?-1.f:1.f)*1.5f*f);
            const float e=on?enter(t,at-.02f,.22f,.3f):0,x=on?enter(t,at+.26f,.18f,.4f):0;const Frame away{{0,-8000,0}};
            art.flat(g,i?art.sunbag:art.soil,e>0?tag:away,1.05f*std::max(.05f,e),14);
            art.flat(g,art.wrong,x>0?tag.turn(Z,-lean)*Frame{{i?250.f:200.f,50,30}}:away,.62f*std::max(.05f,x),14);}
    }

    // ---------------------------------------------------------------- the bridge: a chain that folds
    static constexpr int LINKS=54;
    V bead(int i,float t)const{
        // Slack: a limp necklace hanging in the light. Folded: helices and sheets packed into a knot.
        float u=i/float(LINKS-1);
        const float S_=mix(1.f,1.55f,ss(ALPHA,ALPHA+.5f,t));
        V o{0,1470,-60};
        V slack=o+V{(u-.5f)*2300,130-560*(1-sq(2*u-1))+26*sinf(t*.9f+u*9),44*sinf(t*.7f+u*14)};
        // three helices joined by turns
        float w=u*3;int leg=std::min(2,int(w));float q=w-leg;
        V base=o+V{-150.f+150*leg,(leg&1?1:-1)*(q-.5f)*430+40,leg==1?-90.f:70.f};
        float a=q*tau*3.6f+leg*2;float r=74*sat(sinf(pi*q)*2.6f);
        V fold=base+V{r*cosf(a),0,r*sinf(a)};
        if(q>.86f&&leg<2){float e=ss(.86f,1.f,q);V nxt=o+V{-150.f+150*(leg+1),(leg&1?1:-1)*.5f*430+40,leg+1==1?-90.f:70.f};fold=mix(fold,nxt,e*.5f);}
        V c=o;float s=t*.5f;V v=(fold-c)*S_;fold=c+V{v.x*cosf(s)+v.z*sinf(s),v.y,-v.x*sinf(s)+v.z*cosf(s)};
        float at=ALPHA+.06f+.010f*fabsf(i-LINKS*.5f);
        float k=t<at?0:1-expf(-(t-at)*5.5f)*cosf((t-at)*9);
        return mix(slack,fold,k);
    }
    void chain(Mesh& g,float t)const{
        float in=enter(t,PREDICT-.35f,.7f,.05f);V away=Y*(in>0?(1-in)*2600:9000);
        const V hue[4]={rgb(0xe8622c),rgb(0xf4b83e),rgb(0x2b8f92),rgb(0xf2a08e)};
        vector<V> p(LINKS);for(int i=0;i<LINKS;i++)p[i]=bead(i,t)+away;
        g.tube(LINKS*3,8,[&](float u){float f=u*(LINKS-1);int i=std::min(LINKS-2,int(f));return four(cat(p[std::max(0,i-1)],p[i],p[i+1],p[std::min(LINKS-1,i+2)],f-i),8);},Paint(0xf3e6c8,MATTE,.35f));
        for(int i=0;i<LINKS;i++){float land=t>ALPHA?expf(-(t-ALPHA-.2f)*3)*.0f:0;g.oval(p[i],V{27,27,27}*mix(1.f,1.35f,ss(ALPHA,ALPHA+.5f,t)),Paint(hue[(i*7+i/5)%4]*(1+land),ENAMEL,.18f),18,12);}
        const bool near=OPENING<1&&((t>NEVER-.21f&&t<THOUSAND-.56f)||t>FARTOO-.17f&&t<ALPHA-.31f); // her two close shots in the phone shape: the sign hangs above her, whole
        art.flat(g,art.protein,Frame{(near?V{-418,1905,500}:V{0,2010,0})+away+Y*(t>ALPHA?2600*leave(t,ALPHA+.05f,.4f):0)},near?.85f:1.12f,16);
    }
    // A very small box that does one thing.
    const V BOX{0,DECK,-330};
    void littleBox(Mesh& g,float t)const{
        float in=enter(t,ALPHA-.12f,.34f,.2f);
        Scope s(g,Frame{BOX+Y*((1-in)*-1400)});Craft c(g);Paint gold(0xd9a441,BRASS,.26f);
        Craft(g).spin({0,0,0},{Pair{210,0},Pair{210,34},Pair{130,60},Pair{104,120},Pair{98,520},Pair{140,566},Pair{220,580},Pair{220,606},Pair{0,606}},Paint(0xf3e6c8,MATTE,.3f),48);
        c.box({0,716,0},{300,206,210},26,Paint(0x2b8f92,ENAMEL,.3f),3);
        g.rod({-86,828,0},{-86,900,0},6,gold,10);bulb(g,{-86,912,0},17,1.2f+.8f*sinf(t*9));
        g.patch(4,4,[&](float u,float v){return Vertex(V{(u-.5f)*210,722+(v-.5f)*104,106.5f},Paint(V{.42f,.90f,.95f}*(.9f+.2f*sinf(t*7+u*5)),LAMP),Q{},Z);});
        for(int i=0;i<3;i++)g.oval({70.f+i*30-10,650,106},{9,9,7},gold,12,8);
        art.flat(g,art.fold,Frame{{0,330,240}}.turn(X,-.05f),.86f,14);
        float m=enter(t,NOBEL-.06f,.42f,.22f);V d{0,800+(1-m)*2200,150};
        for(int e:{-1,1})g.patch(4,20,[&](float u,float v){V p=mix(d+V{e*20.f,150,0},V{e*170.f,860+(1-m)*2200,30},v);return Vertex(p+V{(u-.5f)*44,0,6*sinf(v*8)},Paint(0x2f5fae,VELVET,.4f),Q{u*44,v*300,2,0});});
        art.flat(g,art.medal,Frame{d+V{0,-190,20}}.turn(Y,.35f*sinf(t*3)*expf(-(t-NOBEL)*1.2f)),.78f,18);
    }
    // Guess against fact, and shapes by the hundred.
    void shapes(Mesh& g,float t)const{
        float at=t0("narrow",ALPHA);
        if(t>LIFE-.17f&&!(OPENING<1&&t>MIND-.11f)){art.flat(g,art.dream,Frame{V{-1080,1180,-160}+Y*((1-enter(t,LIFE-.10f,.45f,.12f))*3200)}.turn(Y,.16f),1.08f,16);
        art.flat(g,art.fact,Frame{V{1080,1180,-160}+Y*((1-enter(t,LIFE+.25f,.45f,.12f))*3200)}.turn(Y,-.16f),1.08f,16);}
        Dice d{505};d();const V hue[5]={rgb(0xe8622c),rgb(0xf4b83e),rgb(0x2b8f92),rgb(0xf2a08e),rgb(0xfaf0d8)};
        for(int i=0;i<90;i++){
            float r1=d(),r2=d(),r3=d(),r4=d();float on=enter(t,at+.8f+i*.05f,.3f,.3f);
            float a=(i%18-8.5f)*.125f;int row=i/18;V p{2750*sinf(a)/.875f,1720+row*400.f+70*r1,-1350.f-200*r3};
            if(fabsf(p.x)<1720&&row>0)p.y=-9000;
            if(on<=0)p.y=-9000;
            Scope s(g,Frame{p}.turn(Y,t*(.3f+.5f*r2)+r3*6).turn(X,r4*3));
            g.tube(70,7,[&](float u){float q=u*tau*(3+int(r1*4));return four(V{(70+34*sinf(q*2.3f+r2*9))*cosf(q),120*(u-.5f)*(1+r3)+30*sinf(q*1.7f),(70+34*sinf(q*2.3f+r2*9))*sinf(q)}*std::max(.05f,1.25f*on),21);},Paint(hue[i%5],ENAMEL,.25f));
        }
    }
    // Behind the last words: everything nobody has thought of yet, under dust sheets, as far as the dark goes.
    void shrouds(Mesh& g,float t)const{
        float k=ss(IMAGINE-.9f,IMAGINE+.4f,t);
        const V silk[3]={{.42f,.20f,.46f},{.12f,.36f,.42f},{.60f,.26f,.20f}};
        for(int row=0;row<6;row++)for(int i=-5;i<=5;i++){
            Dice d{uint32_t(900+row*31+i*7)};d();
            int kind=int(d()*4);float w=300+110*d(),h=(kind==1?1650:kind==3?760:1120)+320*d(),turn_=d()*tau;V p{i*1120.f+(row&1)*560,-4,-1500-row*1250.f};
            if(row==0&&abs(i)<1)p.y=-9000;
            float near_=k*powf(.70f,row);V hue=silk[(i+row*2+30)%3]*(.05f+.95f*near_);
            Scope s(g,Frame{p}.turn(Y,.3f*(d()-.5f)));
            g.patch(120,36,[&](float u,float v){
                float a=u*tau,c=cosf(a),z=sinf(a);
                // The thing underneath: a crate, a tall stand, a dome, or something low and wide.
                float square=1/powf(powf(fabsf(c),kind==0?7.f:2.2f)+powf(fabsf(z),kind==0?7.f:2.2f),1/(kind==0?7.f:2.2f));
                float up=1-v,top=kind==1?.20f:kind==2?.62f:.93f;          // v runs from the crown to the hem
                float lid=.24f,r,y;
                if(v<lid){float q=v/lid;r=w*square*top*q;y=h*(1-(kind==2?.30f:kind==1?.05f:.02f)*q*q);}
                else{float q=(v-lid)/(1-lid);y=mix(h*(1-(kind==2?.30f:kind==1?.05f:.02f)),0.f,q);r=w*square*mix(top,kind==1?1.02f:1.10f,powf(q,kind==1?1.6f:1.1f))+90*powf(q,7.f);}
                // Folds hang from the edge, sharp at the ridge and wide at the hem.
                float hang=ss(lid*.8f,1,v),n=kind==1?9:13;
                float f1=1-fabsf(sinf(a*n*.5f+turn_+.8f*sinf(a*2+turn_))),f2=1-fabsf(sinf(a*n*.93f+turn_*2));
                r+=hang*(58*(powf(f1,1.6f)-.35f)+24*(f2-.4f));(void)up;
                return Vertex(V{r*c,y+4,r*z*.86f},Paint(hue,VELVET,.46f),Q{a*400,v*h,2,0});},true,-1);
            if(row<2){g.rod({w*.9f,4,w+150},{w*.9f,250,w+150},7,Paint(0xd9a441,BRASS,.3f),8);art.flat(g,art.mystery,Frame{{w*.9f,240,w+158}},.42f,6,V{1,1,1}*(.05f+.95f*near_));}
        }
    }
};
} // namespace jf::numbers
