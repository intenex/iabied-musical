#pragma once
// No. 06, Correct Nest: every drawing and every word made for the picture (the read-along is laid over it by the page).
// Words hang in the night on paper luggage labels, the way a storyteller would tie a note to a thing.
#include "signs.hpp"

namespace jf::numbers {
struct NestArt:Signs {
    static constexpr unsigned PAPER=0xf4e8cd,INKBLUE=0x1d2547,AMBER=0xe8932a,GREY=0x4a5370,SLATE=0x2a3038,CHALK=0xf3f1e6,OAK=0xa06a3c,BLUE=0x3d7bff;
    int sky,title,number,prime,four,six,ninetyone,pictured,knows,cares,answer,wind,river,home,smart,smartBlue,dial,dialBlue,pennant,third,hoping,built,nobody,welcome,unused,spiral,book,count[6],digit[10],forecast,earth,quilt;

    static NSString* story(){static bool once=[]{for(NSString* f in @[@"Fraunces-700.ttf",@"Fraunces-300i.ttf"])CTFontManagerRegisterFontsForURL((__bridge CFURLRef)[NSURL fileURLWithPath:[@"public/fonts/static/" stringByAppendingString:f]],kCTFontManagerScopeProcess,nullptr);return true;}();(void)once;return @"Fraunces-Regular";} // 700
    static NSString* slant(){story();return @"Fraunces-Italic";}
    static NSString* pencil(){return @"Noteworthy-Bold";}
    static NSString* engraved(){return @"Copperplate-Bold";}

    static void tick(Brush& b,float x,float y,float s,unsigned k){b.line({{x-s*.46f,y},{x-s*.12f,y-s*.36f},{x+s*.50f,y+s*.44f}},s*.17f,k);}
    static void cross(Brush& b,float x,float y,float s,unsigned k){b.line({{x-s*.36f,y-s*.36f},{x+s*.36f,y+s*.36f}},s*.17f,k);b.line({{x-s*.36f,y+s*.36f},{x+s*.36f,y-s*.36f}},s*.17f,k);}
    // A luggage label: cut corners at the top, a ringed hole for the string.
    int label(int w,int h,std::function<void(Brush&)> write,unsigned paper=PAPER,unsigned ink=INKBLUE){
        return cut(w,h+90,[=](Brush& b){
            const float m=w*.5f,c=90;
            b.shape({{10,10},{w-10.f,10},{w-10.f,h-4.f},{w-10.f-c*1.4f,h+82.f},{10+c*1.4f,h+82.f},{10,h-4.f}},paper,false,6,.05f);
            b.line({{26,26},{w-26.f,26},{w-26.f,h-12.f},{w-c*1.4f-18,h+66.f},{c*1.4f+18,h+66.f},{26,h-12.f},{26,26}},3,ink);
            b.disc(m,h+40.f,19,AMBER,4,0);b.disc(m,h+40.f,9,ink,0,0);
            write(b);
        });
    }
    int two(NSString* s,NSString* gloss,int w,float size,float small){
        return label(w,gloss?int(size+small*2.2f+40):int(size+66),[=](Brush& b){
            const float h=gloss?size+small*2.2f+40:size+66;
            if(gloss){set(b,s,w*.5f,h-size*.98f-6,size,INKBLUE,w-84,story());set(b,gloss,w*.5f,small*.98f+8,small,GREY,w-84,story());}
            else set(b,s,w*.5f,h*.5f-size*.32f,size,INKBLUE,w-84,story());
        });
    }
    int board(NSString* s,bool right,unsigned paint){ // a painted wooden pointer
        return cut(620,170,[=](Brush& b){
            if(right)b.shape({{12,14},{520,14},{606,85},{520,156},{12,156},{40,85}},paint,false,7,.12f);else b.shape({{608,14},{100,14},{14,85},{100,156},{608,156},{580,85}},paint,false,7,.12f);
            for(float y:{44.f,78.f,120.f})b.line({{70,y},{240,y+4},{420,y-3},{530,y+2}},1.5f,0x6a4526,true);
            set(b,s,right?290:330,52,92,PAPER,410,story());
        });
    }
    int plate(NSString* s,unsigned metal,unsigned pen){
        return sheet(560,170,[=](Brush& b){b.box(0,0,560,170,metal,0,0);for(float in:{9.f,17.f})b.line({{in,in},{560-in,in},{560-in,170-in},{in,170-in},{in,in}},in<12?4:1.6f,pen);set(b,s,280,50,104,pen,490,engraved());for(float x:{34.f,526.f})for(float y:{34.f,136.f})b.disc(x,y,7,pen,0,0);});
    }
    int face(NSString* s,unsigned ground,unsigned pen,unsigned soft){ // the compass card
        return sheet(600,600,[=](Brush& b){
            b.box(0,0,600,600,ground,0,0);
            for(int r=0;r<3;r++){float q=292-r*13.f;CGContextSetLineWidth(b.c,r==1?5:2);b.tone(pen);CGContextStrokeEllipseInRect(b.c,CGRectMake(300-q,300-q,2*q,2*q));}
            for(int i=0;i<72;i++){float a=i*tau/72,l=i%18==0?44:i%6==0?28:14;b.line({{300+262*sinf(a),300+262*cosf(a)},{300+(262-l)*sinf(a),300+(262-l)*cosf(a)}},i%18==0?7:i%6==0?4:2,pen);}
            star(b,300,300,206,40,4,soft,0,0);star(b,300,300,130,40,4,soft,pi/4,0);
            CGContextSetLineWidth(b.c,2);b.tone(pen,.6f);CGContextStrokeEllipseInRect(b.c,CGRectMake(300-150,300-150,300,300));
            set(b,s,300,392,74,pen,330,engraved());
        });
    }

    NestArt(){
        white=sheet(48,48,[](Brush& b){b.box(0,0,48,48,0xffffff,0,0);});
        // The night: indigo, a river of stars across it, a pale breath of light where it meets the hills.
        sky=sheet(1500,880,[](Brush& b){
            b.fade(0,300,1500,580,0x14235c,0x070b26);b.fade(0,0,1500,301,0x3a5f86,0x14235c);
            Dice d{4711};d();auto gauss=[&]{return (d()+d()+d()+d()-2)*.86f;};
            auto along=[](float u){return P{-60+u*1620,190+u*560+70*sinf(u*5.1f)};};
            auto cloud=[&](P at,float r,unsigned k,float a){V q=rgb(k);CGFloat c[8]={q.x,q.y,q.z,a,q.x,q.y,q.z,0};auto space=CGColorSpaceCreateDeviceRGB();auto g=CGGradientCreateWithColorComponents(space,c,nullptr,2);CGContextDrawRadialGradient(b.c,g,CGPointMake(at.x,at.y),0,CGPointMake(at.x,at.y),r,0);CGGradientRelease(g);CGColorSpaceRelease(space);};
            const unsigned dust[]={0x6f7fd0,0x9a7fc8,0x5fa6c8,0xc9a6d8,0xe8cfc0};
            for(int i=0;i<520;i++){P q=along(d());float k=gauss();q+=P{-k*62,k*150};cloud(q,30+d()*110,dust[int(d()*4.99f)],.030f+.050f*d());}
            for(int i=0;i<150;i++){P q=along(d());float k=gauss()*.35f;q+=P{-k*62,k*150+16};cloud(q,14+d()*46,0x0a0f30,.10f+.16f*d());} // lanes of dust
            for(int i=0;i<9000;i++){P q=i<6200?along(d()):P{d()*1500,120+d()*760};if(i<6200){float k=gauss();q+=P{-k*70,k*165};}float r=.45f+1.05f*d()*d();b.tone(d()<.7f?0xfff6e6:d()<.5f?0xbfd6ff:0xffd9b8,.28f+.72f*d());CGContextFillEllipseInRect(b.c,CGRectMake(q.x-r,q.y-r,2*r,2*r));}
        });
        title=letters(@"CORRECT  NEST",1500,270,226,0xffd98a,0x27305e,story());
        number=two(@"No. 06",nil,470,96,0);
        // The storyteller's notes. The birds never do these sums: a reader of the book pencilled them in.
        prime=two(@"PRIME",@"it won’t split into equal rows",820,120,58);
        four=two(@"4 = 2 × 2",nil,470,96,0);six=two(@"6 = 2 × 3",nil,470,96,0);
        ninetyone=label(900,250,[](Brush& b){set(b,@"91 = 7 × 13",400,122,128,INKBLUE,640,story());cross(b,790,168,104,GREY);set(b,@"equal rows, after all",450,42,60,GREY,800,story());});
        pictured=two(@"as he pictures it",nil,720,86,0);
        knows=label(560,210,[](Brush& b){set(b,@"KNOWS",220,66,128,INKBLUE,350,story());tick(b,460,112,104,0x2f8f6a);});
        cares=label(560,210,[](Brush& b){set(b,@"CARES",220,66,128,INKBLUE,350,story());cross(b,460,112,104,GREY);});
        answer=sheet(420,460,[](Brush& b){ // chalked on a captain's slate before you've finished asking
            b.box(0,0,420,460,SLATE,0,0);Dice d{77};d();for(int i=0;i<240;i++){float x=d()*420,y=d()*460;b.tone(0x8a94a0,.02f+.05f*d());CGContextFillEllipseInRect(b.c,CGRectMake(x-30*d(),y-8,60,16));}
            NSString* f=@"Chalkduster";set(b,@"7",120,270,190,CHALK,200,f);tick(b,290,330,130,0xffcf6a);set(b,@"4",120,56,190,CHALK,200,f);cross(b,290,122,120,0xa9b4c2);
        });
        forecast=sheet(420,300,[](Brush& b){
            b.box(0,0,420,300,PAPER,0,0);b.line({{14,14},{406,14},{406,286},{14,286},{14,14}},5,INKBLUE);
            for(int j=0;j<3;j++){float y=172-j*46;vector<Pair> q;for(int i=0;i<=12;i++)q.push_back({60+i*22.f,y+13*sinf(i*.9f+j)});b.line(q,11,0x3f7f86,true);b.shape({{332,y+22},{372,y+2},{330,y-18}},0x3f7f86,false,0,0);}
            set(b,@"WIND: EAST",210,218,50,INKBLUE,360,story());
        });
        wind=two(@"SAME FORECAST",nil,820,110,0);
        river=board(@"RIVER",false,0x3f7f86);home=board(@"HOME",true,0xc9772f);
        smart=plate(@"SMART¦wheel",0xd9a94e,0x3a2412);smartBlue=plate(@"SMART¦wheel",0x10204e,0xa9c8ff);
        dial=face(@"WANTS",0xf6ecd2,0x2a2140,0xe2c58a);dialBlue=face(@"WANTS",0x0a1436,0x9dc0ff,0x1f3f8f);
        pennant=cut(620,220,[](Brush& b){b.shape({{10,14},{600,110},{10,206}},AMBER,false,7,.10f);set(b,@"OUR NEST",220,84,72,INKBLUE,370,story());});
        third=two(@"PLANET 3",@"that’s us",560,104,58);
        hoping=label(1240,230,[](Brush& b){set(b,@"HOPING IT WILL CARE",620,134,92,INKBLUE,1130,story());set(b,@"= hoping it will count stones",620,44,76,0xa8621a,1130,story());});
        built=two(@"IT COULD BE BUILT TO CARE",nil,1200,92,0);nobody=two(@"NOBODY KNOWS HOW",nil,960,104,0);
        welcome=sheet(1400,240,[](Brush& b){b.box(0,0,1400,240,0xf7ecd4,0,0);for(int i=0;i<28;i++)b.shape({{i*50.f,0},{i*50.f+50,0},{i*50.f+25,34}},i&1?0xc9772f:0x3f7f86,false,0,0);set(b,@"WELCOME, FRIEND",700,76,146,INKBLUE,1280,story());});
        unused=sheet(560,200,[](Brush& b){b.box(0,0,560,200,0x9a6a40,0,0);for(int i=0;i<4;i++)b.line({{0,i*50.f+2},{560,i*50.f+2}},4,0x5a3a20);set(b,@"STONES",280,96,82,0x2a180c,480,story());set(b,@"never opened",280,34,54,0x2a180c,480,story());});
        spiral=cut(520,520,[](Brush& b){vector<Pair> q;for(int i=0;i<=150;i++){float u=i/150.f,a=u*tau*3.1f,r=18+205*u;q.push_back({260+r*cosf(a),260+r*sinf(a)});}b.line(q,46,0x2d2350,true);b.line(q,30,0xf6d9a8,true);});
        book=sheet(620,420,[](Brush& b){ // the open pages of the storybook
            b.box(0,0,620,420,0xf6ead0,0,0);b.fade(296,0,30,420,0xd8c49c,0xe6d6b2);
            for(int s:{0,1})for(int i=0;i<6;i++)if(s||i>2)b.line({{s*320+44.f,330-i*46.f},{s*320+244.f-(i%3)*30,330-i*46.f}},7,0x8a7a62);
            for(int i=0;i<7;i++){float a=i*tau/7;b.disc(150+62*cosf(a),265+30*sinf(a),20,i==3?0xe8932a:0xc98a3a,4,0);}
            for(int i=0;i<26;i++){float a=i*tau/26;b.line({{150+100*cosf(a),262+52*sinf(a)},{150+124*cosf(a+.3f),262+70*sinf(a+.3f)}},6,0x6a4526);}
        });
        {NSString* n[6]={@"2",@"3",@"5",@"7",@"4",@"6"};for(int i=0;i<6;i++)count[i]=cut(220,220,[=](Brush& b){b.disc(110,110,102,0x6a4a30,0,0);b.disc(110,110,94,PAPER,4,0);b.disc(110,110,82,PAPER,3,0);set(b,n[i],110,56,150,INKBLUE,170,story());});} // a turned wooden counter in front of each nest
        for(int i=0;i<10;i++)digit[i]=cut(190,230,[i](Brush& b){NSString* s=[NSString stringWithFormat:@"%d",i];for(int pass=0;pass<2;pass++){ // numbers to water a plant with
            auto font=CTFontCreateWithName((__bridge CFStringRef)story(),220,nullptr);auto str=[[NSAttributedString alloc]initWithString:s attributes:@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)font,(__bridge NSString*)kCTForegroundColorFromContextAttributeName:@YES}];auto l=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
            double wd=CTLineGetTypographicBounds(l,nullptr,nullptr,nullptr);b.tone(pass?0xdce8ff:0x2f62d8);CGContextSetTextDrawingMode(b.c,pass?kCGTextFill:kCGTextFillStroke);CGContextSetLineWidth(b.c,pass?0:26);CGContextSetLineJoin(b.c,kCGLineJoinRound);CGContextSetTextMatrix(b.c,CGAffineTransformIdentity);CGContextSetTextPosition(b.c,95-wd*.5,42);CTLineDraw(l,b.c);CGContextSetTextDrawingMode(b.c,kCGTextFill);CFRelease(l);CFRelease(font);}});
        // The blue world: a felt globe, seen as a map of longitude and latitude.
        earth=sheet(1024,512,[](Brush& b){
            b.fade(0,0,1024,512,0x2f73b8,0x2f73b8);b.fade(0,150,1024,212,0x2a69ae,0x3a86c6);
            auto land=[&](std::initializer_list<Pair> q,unsigned k=0x5fa05a){vector<Pair> v;for(auto p:q)v.push_back({(p.x+180)/360*1024,(p.y+90)/180*512});b.shape(v,k,true,3,.10f);};
            land({{-165,66},{-125,70},{-95,72},{-80,68},{-62,58},{-56,50},{-70,44},{-80,32},{-81,26},{-90,30},{-97,24},{-88,16},{-79,9},{-92,14},{-106,22},{-115,32},{-124,42},{-130,54},{-150,60}});
            land({{-78,9},{-62,11},{-50,1},{-35,-7},{-40,-22},{-55,-34},{-65,-45},{-70,-54},{-74,-44},{-71,-22},{-80,-6}});
            land({{-10,36},{-9,44},{0,48},{8,54},{12,64},{26,71},{42,67},{70,72},{105,77},{140,73},{178,67},{160,60},{142,54},{130,43},{121,38},{121,30},{108,20},{104,10},{98,16},{88,22},{80,9},{73,20},{60,25},{52,15},{43,14},{36,30},{28,37},{18,40},{8,43}},0x6fa85c);
            land({{-16,14},{-10,30},{10,36},{30,31},{42,12},{51,11},{40,-5},{38,-18},{30,-31},{19,-34},{12,-18},{9,2},{-6,5}},0xb09a56);
            land({{114,-22},{130,-12},{142,-11},{152,-25},{148,-38},{134,-33},{116,-34}},0xb88a4e);land({{-50,60},{-42,60},{-20,72},{-30,82},{-58,80},{-55,70}},0xe8eef2);land({{47,-14},{50,-16},{47,-25},{44,-22}});land({{131,33},{140,36},{142,42},{138,37}});land({{-5,51},{1,52},{-3,58}});land({{100,2},{118,5},{116,-4},{104,-6}});
            b.box(0,0,1024,30,0xeef3f6,0,0);
        });
        quilt=sheet(700,700,[](Brush& b){ // patched sailcloth
            const unsigned k[]={0xf0e2c0,0xe2b56a,0xc9d8d0,0xe8c9b0,0xb9c8dd};for(int j=0;j<5;j++)for(int i=0;i<5;i++){b.box(i*140,j*140,140,140,k[(i*2+j*3)%5],0,0);}
            for(int i=0;i<=5;i++)for(int s=0;s<35;s++){float a=s*20+4;b.line({{i*140.f+6,a},{i*140.f+6,a+9}},3,0x6a5a48);b.line({{a,i*140.f+6},{a+9,i*140.f+6}},3,0x6a5a48);}
        });
        open();
    }
};
} // namespace jf::numbers
