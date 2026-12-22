#pragma once
// No. 09, Could a Superintelligence Do That?: every drawing and every word in Studio Nine.
// The words painted here are the whole on-screen copy of the film (the sung lyrics are added later by the page).
#include "theatre.hpp"

namespace jf::numbers {
struct QuizArt:Studio {
    static constexpr unsigned TEAL=0x1f7a80,DEEP=0x114a55,NIGHT=0x0c2c36,ORANGE=0xe8622c,MUSTARD=0xf4b83e,CREAM=0xfaf0d8,PINK=0xf2a08e,RED=0xc22f2a,INK=0x1d1a22,GREEN=0x5b9a45,BRASSY=0xd9a441;
    static constexpr const char* HEAVY="Futura-CondensedExtraBold";
    static NSString* heavy(){return @"Futura-CondensedExtraBold";}
    static NSString* medium(){return @"Futura-Medium";}
    static NSString* script(){return @"SignPainter-HouseScript";}

    int cyc,floor,logo,yes,applause,onair,no;
    int white,number[5],rule,super,cueDo,cueYes,cueOoh,cueShh,cueBuzz,would,wouldBack,physics,smart;
    int plaque[5],nameplate,humanity,zero,blank,crate,bell;
    int lock,code,hello,nophone,labelPhone,labelSpeaker,labelLight,labelCamera,sealed,chips,labelMind,parts[4];
    int factory,rulerTag,soil,sunbag,grassTag,cell,clock,seed,carbon,oxygen,airTag,woodTag,wrong;
    int news,protein,fold,dream,fact,medal,calendar,mystery,wing;

    static void star(Brush& b,float x,float y,float R,float r,int n,unsigned fill,float turn_=0,float line=0){
        vector<Pair> q;for(int i=0;i<2*n;i++){float a=i*pi/n+turn_,k=i&1?r:R;q.push_back({x+k*sinf(a),y+k*cosf(a)});}
        b.shape(q,fill,false,line,0);
    }
    // The four-point "atomic" sparkle of the period.
    static void sparkle(Brush& b,float x,float y,float R,unsigned fill){
        vector<Pair> q;for(int i=0;i<16;i++){float a=i*pi/8,k=i%4==0?R*(i%8==0?1.f:.74f):i%2==0?R*.30f:R*.12f;q.push_back({x+k*sinf(a),y+k*cosf(a)});}
        b.shape(q,fill,false,0,0);
    }
    static void rounded(Brush& b,float x,float y,float a,float h,float r,unsigned fill,float line=0,unsigned pen=INK){
        auto path=CGPathCreateWithRoundedRect(CGRectMake(x,y,a,h),r,r,nullptr);
        b.tone(fill);CGContextAddPath(b.c,path);CGContextFillPath(b.c);
        if(line>0){b.pen(line,pen);CGContextAddPath(b.c,path);CGContextStrokePath(b.c);}
        CGPathRelease(path);
    }
    static float wide(NSString* s,NSString* font,float size){
        auto f=CTFontCreateWithName((__bridge CFStringRef)font,size,nullptr);
        auto str=[[NSAttributedString alloc]initWithString:s attributes:@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)f}];
        auto l=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
        double len=CTLineGetTypographicBounds(l,nullptr,nullptr,nullptr);CFRelease(l);CFRelease(f);return float(len);
    }
    // A line of type in the middle of `room`, as large as fits up to `size`.
    static void set(Brush& b,NSString* s,float x,float y,float size,unsigned k,float room,NSString* font=nil){
        if(!font)font=heavy();
        NSString* f=font;float z=size;NSString* said=Brush::say(s,f,z);
        float w=wide(said,f,z);if(w>room)size*=room/w;
        b.text(s,x,y,size,k,font,0,1);
    }
    // A cue card on white board, as the floor manager holds them up.
    int cue(NSString* s,unsigned k){return sheet(620,400,[=](Brush& b){rounded(b,0,0,620,400,0,0xfdf8ec);b.line({{26,26},{594,26},{594,374},{26,374},{26,26}},7,k);set(b,s,310,130,210,k,520);});}
    int tag(NSString* s,unsigned ground=CREAM,unsigned k=INK,int w=520,int h=120){return cut(w,h,[=](Brush& b){rounded(b,4,4,b.w-8,b.h-8,26,ground,7);set(b,s,b.w/2,h*.27f,h*.66f,k,b.w-56);});}
    int litBox(NSString* s,int w,int h,unsigned ground,unsigned k){return sheet(w,h,[=](Brush& b){rounded(b,0,0,b.w,b.h,0,ground);b.line({{14,14},{b.w-14,14},{b.w-14,b.h-14},{14,b.h-14},{14,14}},5,k);set(b,s,b.w/2,h*.235f,h*.74f,k,b.w-64);});}
    int proof(NSString* who,NSString* when){
        return sheet(900,300,[=](Brush& b){
            b.fade(0,0,900,300,0xc98d2f,0xf0c763);
            b.line({{20,20},{880,20},{880,280},{20,280},{20,20}},6,0x6b4313);b.line({{34,34},{866,34},{866,266},{34,266},{34,34}},2.5f,0x6b4313);
            for(float x:{48.f,852.f})for(float y:{48.f,252.f})b.disc(x,y,9,0x8a5a1c,3,0);
            set(b,@"ALREADY DONE BY",450,198,54,0x5a3410,700,medium());
            set(b,who,450,when?92:78,when?110:124,0x3b1f08,790);
            if(when)set(b,when,450,46,42,0x5a3410,600,medium());
        });
    }

    QuizArt(){
        white=sheet(48,48,[](Brush& b){b.box(0,0,48,48,0xffffff,0,0);});
        cyc=sheet(1500,760,[](Brush& b){
            b.fade(0,0,1500,760,0x2b8f92,0x135865);
            // Rings, orbits and sparkles, tone on tone.
            for(int i=11;i>0;i--){b.tone(i&1?0x1f7a80:0x268790,.55f);CGContextFillEllipseInRect(b.c,CGRectMake(750-i*74.f,300-i*74.f,i*148.f,i*148.f));}
            for(int i=0;i<24;i++){float a=i*pi/12;b.line({{750+150*sinf(a),300+150*cosf(a)},{750+880*sinf(a),300+880*cosf(a)}},i&1?3.f:7.f,0x2f9a9b);}
            for(auto [x,y,r,k]:{std::tuple{170.f,560.f,74.f,MUSTARD},std::tuple{330.f,300.f,40.f,CREAM},std::tuple{100.f,210.f,46.f,PINK},std::tuple{1330.f,560.f,74.f,MUSTARD},std::tuple{1170.f,300.f,40.f,CREAM},std::tuple{1400.f,210.f,46.f,PINK},std::tuple{430.f,640.f,34.f,PINK},std::tuple{1070.f,640.f,34.f,PINK}})sparkle(b,x,y,r,k);
            for(auto [x,y,w,h,a]:{std::tuple{245.f,440.f,120.f,34.f,.5f},std::tuple{1255.f,440.f,120.f,34.f,-.5f}})for(float e:{a,a+1.05f,a-1.05f})b.on(x,y,1,e,[&,w=w,h=h]{vector<Pair> q;for(int i=0;i<40;i++){float u=i*tau/40;q.push_back({w*cosf(u),h*sinf(u)});}b.trace(q,true,true);b.pen(4,CREAM);CGContextStrokePath(b.c);});
            for(float x:{245.f,1255.f})b.disc(x,440,15,ORANGE,0,0);
        });
        floor=sheet(1508,1060,[](Brush& b){
            b.box(0,0,1508,1060,0x2a6a70,0,0);
            const float x=754,y=560;
            for(int i=6;i>0;i--){float r=i*84.f;b.tone(i&1?0x2a6a70:0x357d80);CGContextFillEllipseInRect(b.c,CGRectMake(x-r*1.45f,y-r,r*2.9f,r*2));}
            vector<Pair> q;for(int i=0;i<32;i++){float a=i*pi/16,k=i&1?196.f:470.f;q.push_back({x+1.45f*k*sinf(a),y+k*cosf(a)});}
            b.shape(q,0xe9b64a,false,0,0);
            q.clear();for(int i=0;i<32;i++){float a=(i+1)*pi/16,k=i&1?150.f:330.f;q.push_back({x+1.45f*k*sinf(a),y+k*cosf(a)});}
            b.shape(q,0xf3ddae,false,0,0);
            b.tone(0xd9572b);CGContextFillEllipseInRect(b.c,CGRectMake(x-1.45f*150,y-150,2.9f*150,300));
        });
        // The programme's own sign.
        logo=cut(1500,640,[](Brush& b){
            star(b,750,330,300,215,22,MUSTARD,0,0);
            b.shape({{60,150},{1440,100},{1470,500},{30,540}},ORANGE,false,0,.0f);
            b.shape({{86,176},{1416,128},{1442,476},{60,512}},RED,false,0,.0f);
            set(b,@"COULD A",470,402,112,CREAM,560);
            set(b,@"SUPERINTELLIGENCE",750,236,186,CREAM,1270);
            set(b,@"DO THAT?",1010,140,112,MUSTARD,620);
            set(b,@"The Quiz Show",1060,418,92,MUSTARD,520,script());
            set(b,@"Studio Nine",430,152,92,PINK,460,script());
        });
        yes=litBox(@"YES!",520,300,0xffd25a,0x9a2a1c);
        no=litBox(@"NO",300,220,0xd6382c,0xfff2dc);
        applause=litBox(@"APPLAUSE",760,190,0xfff0c8,0xb02a22);
        onair=litBox(@"ON AIR",560,190,0xd3281f,0xfff1dc);
        physics=litBox(@"PHYSICS ALLOWS IT",760,170,0xbfe3cf,0x12464e);
        smart=litBox(@"SMART ENOUGH",760,170,0xffdc86,0x8a2f16);
        NSString* big[4]={@"1",@"2",@"3",@"★"};unsigned ground[5]={0x3a4f9e,0x1b6f80,0xa8354e,MUSTARD,0x7c4a86};
        // Four numbered cards, and a plain sunburst that stands behind the Hostess for the choruses.
        for(int i=0;i<5;i++)number[i]=sheet(1000,740,[=](Brush& b){
            b.box(0,0,1000,740,ground[i],0,0);
            for(int k=0;k<32;k++){float a=k*pi/16;b.shape({{500,340},{500+900*sinf(a),340+900*cosf(a)},{500+900*sinf(a+pi/32),340+900*cosf(a+pi/32)}},k&1?0xffffff:0x000000,false,0,0);}
            b.tone(ground[i],.86f);CGContextFillRect(b.c,CGRectMake(0,0,1000,740));
            if(i==4){for(int k=0;k<32;k++){float a=k*pi/16;b.shape({{500,370},{500+330*sinf(a),370+330*cosf(a)},{500+330*sinf(a+pi/32),370+330*cosf(a+pi/32)}},k&1?0xf2a08e:0xf4b83e,false,0,0);}star(b,500,370,300,215,20,0xd9668a,0,0);star(b,500,370,220,160,20,PINK,.08f,0);for(auto [x,y,r]:{std::tuple{130.f,600.f,70.f},std::tuple{870.f,600.f,70.f},std::tuple{110.f,150.f,50.f},std::tuple{890.f,150.f,50.f}})sparkle(b,x,y,r,CREAM);return;}
            b.disc(500,330,268,CREAM,12,0);b.disc(500,330,236,CREAM,5,0);
            if(i<3)set(b,big[i],500,170,440,RED,400);else star(b,500,330,200,88,5,RED,0,0);
            set(b,i<3?@"QUESTION":@"BONUS ROUND",500,632,100,i<3?CREAM:RED,900);
        });
        rule=sheet(900,620,[](Brush& b){
            b.box(0,0,900,620,CREAM,0,0);b.box(0,470,900,150,ORANGE,0,0);
            set(b,@"TONIGHT’S RULE",450,508,104,CREAM,820);
            set(b,@"ONLY TRICKS",450,336,118,INK,800);set(b,@"HUMANS ALREADY",450,212,118,INK,800);set(b,@"UNDERSTAND",450,88,118,INK,800);
            b.line({{22,22},{878,22},{878,598},{22,598},{22,22}},9,INK);
        });
        super=sheet(900,620,[](Brush& b){
            b.box(0,0,900,620,0xfdf8ec,0,0);b.line({{22,22},{878,22},{878,598},{22,598},{22,22}},9,RED);
            set(b,@"SUPERINTELLIGENT AI",450,440,118,RED,800);
            set(b,@"smarter than",450,310,96,INK,780,medium());set(b,@"every human",450,196,96,INK,780,medium());set(b,@"at everything",450,82,96,INK,780,medium());
        });
        cueDo=cue(@"DO THAT!",RED);cueYes=cue(@"YES!",RED);cueOoh=cue(@"OOOH!",0x2b8f92);cueShh=cue(@"SHHH!",0x7a4f9a);cueBuzz=cue(@"CLAP!",RED);
        would=sheet(760,520,[](Brush& b){b.box(0,0,760,520,0x7a4f9a,0,0);b.line({{20,20},{740,20},{740,500},{20,500},{20,20}},8,CREAM);set(b,@"WOULD IT?",380,205,190,CREAM,660);});
        wouldBack=sheet(760,520,[](Brush& b){b.box(0,0,760,520,CREAM,0,0);b.line({{20,20},{740,20},{740,500},{20,500},{20,20}},8,0x7a4f9a);set(b,@"A DIFFERENT",380,300,112,0x5b3878,640);set(b,@"SONG",380,120,150,0x5b3878,640);});
        plaque[0]=proof(@"HUMANS",@"2023");plaque[1]=proof(@"HUMANS",@"2015");plaque[2]=proof(@"A BLADE OF GRASS",nil);plaque[3]=proof(@"EVERY TREE",nil);plaque[4]=proof(@"ONE NARROW AI",@"2018–2022");
        nameplate=sheet(760,170,[](Brush& b){b.box(0,0,760,170,INK,0,0);b.line({{12,12},{748,12},{748,158},{12,158},{12,12}},4,BRASSY);set(b,@"MR. SOBERSKEPTIC",380,42,112,CREAM,690);});
        humanity=sheet(760,170,[](Brush& b){b.box(0,0,760,170,INK,0,0);b.line({{12,12},{748,12},{748,158},{12,158},{12,12}},4,BRASSY);set(b,@"HUMANITY",380,38,126,CREAM,690);});
        zero=sheet(220,240,[](Brush& b){b.box(0,0,220,240,0x141318,0,0);set(b,@"0",110,42,220,0xfff0cc,190);b.line({{0,120},{220,120}},4,0x000000);});
        blank=sheet(220,240,[](Brush& b){b.box(0,0,220,240,0x141318,0,0);b.line({{0,120},{220,120}},4,0x000000);});
        crate=sheet(420,300,[](Brush& b){b.box(0,0,420,300,0xc4904f,0,0);for(int i=1;i<4;i++)b.line({{0,i*75.f},{420,i*75.f}},5,0x5a3a1c);set(b,@"STUDIO 9",210,104,100,0x5a2a16,360);});
        bell=tag(@"DING DING!",MUSTARD,RED,420,110);
        // ---- question one
        auto phone=[](Brush& b,unsigned ground){b.box(0,0,b.w,b.h,0x101015,0,0);rounded(b,20,24,b.w-40,b.h-48,38,ground);rounded(b,b.w/2-54,b.h-58,108,18,9,0x101015);};
        lock=sheet(420,840,[=](Brush& b){phone(b,0x24476a);
            b.shape({{130,440},{290,440},{290,560},{130,560}},MUSTARD,false,8,0);b.trace({{162,560},{162,620},{185,652},{235,652},{258,620},{258,560}},true,false);b.pen(20,MUSTARD);CGContextStrokePath(b.c);
            b.disc(210,510,17,0x24476a,0,0);b.line({{210,505},{210,470}},12,0x24476a);
            set(b,@"SECRET CODE",210,346,66,CREAM,340);for(int i=0;i<4;i++)b.disc(105+i*70.f,268,20,CREAM,0,0);});
        code=sheet(420,840,[=](Brush& b){phone(b,0x0f2a1f);
            set(b,@"SECRET CODE",210,620,66,0x9fe0b0,340);
            set(b,@"4 7 1 9",210,440,170,0xd9ffdf,340);
            b.disc(210,270,86,0x49b56b,0,0);b.line({{168,272},{200,238},{256,308}},24,0xffffff);});
        labelCamera=sheet(420,840,[=](Brush& b){phone(b,0x1a1216);
            for(float r:{150.f,110.f,70.f}){b.tone(0xff5a3c,.12f+.0018f*(150-r));CGContextFillEllipseInRect(b.c,CGRectMake(210-r,430-r,2*r,2*r));}
            b.disc(210,430,34,0xffb09a,0,0);
            for(int s:{-1,1})for(int v:{-1,1})b.line({{210+s*150.f,430+v*110.f},{210+s*150.f,430+v*160.f},{210+s*100.f,430+v*160.f}},9,CREAM);
            b.disc(210,120,34,RED,8,0);set(b,@"REC",210,690,70,CREAM,300);});
        labelPhone=tag(@"PHONE");labelSpeaker=tag(@"SPEAKER");labelLight=tag(@"POWER LIGHT",MUSTARD,INK,600);
        // ---- question two
        hello=sheet(420,840,[=](Brush& b){phone(b,0x0f2f3a);for(int i=1;i<4;i++){b.trace({{210-i*46.f,560+i*10.f},{210,590+i*34.f},{210+i*46.f,560+i*10.f}},true,false);b.pen(13,0x7ee0df);CGContextStrokePath(b.c);}
            rounded(b,56,330,308,170,40,0xe8fbfa);b.shape({{120,340},{160,340},{104,282}},0xe8fbfa,false,0,0);set(b,@"HELLO",210,372,110,0x114a55,270);});
        nophone=sheet(420,840,[=](Brush& b){phone(b,0x0f2f3a);set(b,@"NO SIGNAL",210,400,72,0x5f8f98,330);});
        sealed=sheet(900,110,[](Brush& b){b.box(0,0,900,110,MUSTARD,0,0);for(int i=0;i<12;i++)b.shape({{i*80.f-30,0},{i*80.f+10,0},{i*80.f+70,110},{i*80.f+30,110}},INK,false,0,0);rounded(b,250,8,400,94,10,CREAM,6);set(b,@"SEALED",450,30,78,RED,360);});
        chips=tag(@"MEMORY CHIPS",MUSTARD,INK,620);labelMind=tag(@"THE AI’S MIND",0xbfe8ea,0x0c2c36,620);
        NSString* part[4]={@"WI-FI",@"MIC",@"SPEAKER",@"DRIVE"};for(int i=0;i<4;i++)parts[i]=tag(part[i],CREAM,RED,360,110);
        // ---- question three
        factory=cut(1500,1080,[](Brush& b){
            const unsigned W=0xb9a27c,D=0x8a5f45;
            for(int i=0;i<3;i++){float x=170+i*180.f;b.shape({{x,520},{x+96,520},{x+80,930-i*50.f},{x+16,930-i*50.f}},0xa84a35);b.box(x+6,880-i*50.f,84,38,CREAM,5,0);
                for(int k=0;k<3;k++)b.disc(x+60+k*44.f,975-i*50.f+k*24.f,40+k*10.f,0xd8d0c4,5,.12f);}
            b.box(60,120,1380,420,W,7);
            for(int i=0;i<5;i++)b.shape({{700+i*148.f,540},{848+i*148.f,540},{848+i*148.f,690},{720+i*148.f,560}},D,false,6);
            for(int i=0;i<9;i++)b.box(110+i*148.f,300,92,150,0xf2cf7a,6,.08f);
            b.box(600,120,260,170,0x4a3a38,6);for(int i=1;i<5;i++)b.line({{600,120+i*34.f},{860,120+i*34.f}},4,0x2a1c1a);
            for(int i=0;i<7;i++)b.wheel(190+i*190.f,80,58,0x4c4a52,0x8a8a90,8);
            rounded(b,80,150,450,112,16,CREAM,7);set(b,@"NEVER BUILT",305,182,80,RED,400);
        });
        rulerTag=sheet(1500,110,[](Brush& b){b.box(0,0,1500,110,MUSTARD,0,0);for(int i=0;i<=50;i++)b.line({{i*30.f,110},{i*30.f,i%5?84.f:60.f}},i%5?4:7,INK);set(b,@"10 METRES WIDE",750,10,66,INK,900);});
        grassTag=cut(760,230,[](Brush& b){rounded(b,4,4,752,222,30,CREAM,7);set(b,@"RUNS ON SUNLIGHT",380,132,80,INK,690);set(b,@"COPIES ITSELF",380,36,80,GREEN,690);});
        cell=cut(760,130,[](Brush& b){rounded(b,4,4,752,122,30,CREAM,7);set(b,@"ONE ALGAE CELL",380,34,88,GREEN,690);});
        clock=sheet(420,420,[](Brush& b){b.disc(210,210,196,CREAM,16,0);for(int i=0;i<12;i++){float a=i*pi/6;b.line({{210+158*sinf(a),210+158*cosf(a)},{210+180*sinf(a),210+180*cosf(a)}},i%3?7:13,INK);}});
        // ---- bonus
        seed=tag(@"ONE SEED",CREAM,INK,420);wrong=cut(300,300,[](Brush& b){b.disc(150,150,140,RED,10,0);b.line({{92,92},{208,208}},38,CREAM);b.line({{208,92},{92,208}},38,CREAM);});
        soil=tag(@"SOIL?",0x7a4f35,CREAM,360);sunbag=tag(@"SUNLIGHT?",MUSTARD,INK,480);
        airTag=cut(860,230,[](Brush& b){rounded(b,4,4,852,222,30,0xd9f0f2,7);set(b,@"CARBON FROM THE AIR",430,132,82,0x0c2c36,790);set(b,@"BECOMES WOOD",430,36,82,0x8a4a24,790);});
        carbon=cut(560,250,[](Brush& b){rounded(b,4,4,552,242,30,CREAM,7);b.disc(74,180,40,0x2a2830,5,0);b.disc(74,74,34,0xff5a48,5,0);
            auto line=[&](NSString* s,float y){NSString* f=heavy();float z=84;NSString* said=Brush::say(s,f,z);float w=wide(said,f,z),room=390;if(w>room)z=84*room/w;b.text(s,136,y,z,INK,heavy());};
            line(@"CARBON",150);line(@"OXYGEN",44);});oxygen=woodTag=seed;
        // ---- the bridge
        news=sheet(860,1060,[](Brush& b){
            b.box(0,0,860,1060,0xf1e8d2,0,0);set(b,@"2008",430,900,130,INK,760);b.line({{50,880},{810,880}},8,INK);b.line({{50,866},{810,866}},3,INK);
            set(b,@"PROTEIN SHAPES:",430,752,104,INK,760);set(b,@"A THOUSAND",430,612,140,INK,760);set(b,@"YEARS AWAY",430,470,140,INK,760);
            for(int c_=0;c_<2;c_++)for(int i=0;i<12;i++){b.tone(0x6b6257,.75f);CGContextFillRect(b.c,CGRectMake(60+c_*385.f,60+i*30.f,i==0?210:350,12));}
        });
        protein=cut(980,230,[](Brush& b){rounded(b,4,4,972,222,30,CREAM,7);set(b,@"PROTEIN",490,120,100,RED,900);set(b,@"a chain that folds into a tiny machine",490,40,58,INK,900,medium());});
        fold=cut(900,230,[](Brush& b){rounded(b,4,4,892,222,30,0xbfe8ea,7);set(b,@"ALPHAFOLD",450,112,112,0x0c2c36,820);set(b,@"an AI that does one thing: folds proteins",450,38,54,0x0c2c36,820,medium());});
        dream=cut(900,300,[](Brush& b){rounded(b,4,4,892,292,30,0xe7dcc2,7);set(b,@"THE 2008 GUESS",450,206,72,0x7a6a50,800);set(b,@"A SUPERINTELLIGENCE",450,120,86,INK,810);set(b,@"FOLDS A FEW EASY ONES",450,36,74,INK,810);});
        fact=cut(900,300,[](Brush& b){rounded(b,4,4,892,292,30,MUSTARD,7);set(b,@"WHAT HAPPENED",450,206,72,0x8a2f16,800);set(b,@"A NARROW AI",450,120,86,INK,810);set(b,@"FOLDED NEARLY ALL",450,36,74,INK,810);});
        medal=cut(460,460,[](Brush& b){b.disc(230,230,216,0xe3ad3b,12,0);b.disc(230,230,184,0xf2c963,6,0);set(b,@"NOBEL PRIZE",230,268,60,0x5a3410,320);set(b,@"CHEMISTRY",230,204,54,0x5a3410,320);set(b,@"2024",230,112,86,0x5a3410,300);});
        calendar=seed;
        mystery=cut(300,420,[](Brush& b){set(b,@"?",150,60,400,CREAM,260);});
        wing=cut(620,1500,[](Brush& b){
            b.shape({{0,0},{620,0},{560,520},{610,980},{470,1490},{0,1490}},0x1d6f78,true,0,.0f);
            for(int i=0;i<3;i++){float y=260+i*440.f;sparkle(b,250+60*(i&1),y,130,i==1?CREAM:MUSTARD);}
            for(int i=0;i<4;i++)b.disc(120+i*110.f,90+i*18.f,34,i&1?ORANGE:PINK,0,0);
        });
        open();
    }
    Q blank_()const{const Piece& q=pieces[white];return {(q.x+24.f)/PAGE,(q.y+24.f)/PAGE,float(q.layer),1};}
    // The same flat as a lit sign: a light box with its own glow.
    void glow(Mesh& g,int which,Frame at,float mm,float bright,float thick=60,unsigned shell=0x24222a)const{
        const Piece& q=pieces[which];Scope s(g,at);
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*q.w*mm,v*q.h*mm,thick*.5f},Paint(V{1,1,1},DISPLAY,.5f),Q{(q.x+2+u*(q.w-4))/PAGE,(q.y+2+v*(q.h-4))/PAGE,float(q.layer),bright},Z);});
        Craft(g).box({0,q.h*mm*.5f,-thick*.5f},{q.w*mm+26,q.h*mm+26,thick*1.96f},8,Paint(shell,ENAMEL,.4f));
    }
};
} // namespace jf::numbers
