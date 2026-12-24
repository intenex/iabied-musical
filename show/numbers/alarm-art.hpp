#pragma once
// No. 16, I Don't Want to Be Alarmist: every drawing and every word in the house. An Art Deco evening at home, 1926.
// The words painted here are the whole on-screen copy of the film (the sung lyrics are added later by the page).
#include "theatre.hpp"
#include "signs.hpp"

namespace jf::numbers {
struct AlarmArt:Signs {
    static constexpr unsigned JADE=0x2c7a69,DEEP=0x174d45,NIGHT=0x101f33,IVORY=0xf5ead2,GOLD=0xd4a64a,DARKGOLD=0x9a6d22,INK=0x17151a,CORAL=0xe0604a,RED=0xc0281f,SMOKE=0x5d6068,SEA=0x173a52;

    // the room
    int panel,cove,header,floor,window_,palm,screen,dial,tagAloud,tagReally;
    // the wall of pictures, and the frame each one opens into
    int mini[4],plate[4],smallPlate[4];
    // the evening paper, the poster
    int news,poster;
    // 1921
    int garage,car,wheel_,bang,note,labelLead,labelGas,poison,unproven,report,stampOne,stampTwo,flash;
    // 1912
    int sea,liner,boat,wave,pass,berg;
    // 1986
    int town,wheelBig,meter,emotional,radio,balloon;
    // today
    int lab,boxSign,firm,drawer,answers,backSoon;
    // the bridge
    int danger,salary,cure,stars_,could,toyShip,toyBoat,globe;
    // the last words
    int freon,sky,treaty,fire,crowd[6];

    static void keyline(Brush& b,float in,float w,unsigned k){b.line({{in,in},{b.w-in,in},{b.w-in,b.h-in},{in,b.h-in},{in,in}},w,k);}
    // Stepped corners, the period's favourite border.
    static void stepped(Brush& b,float in,float s,float w,unsigned k){
        float a=in,c=b.w-in,d=b.h-in;
        b.line({{a+2*s,a},{c-2*s,a},{c-2*s,a+s},{c-s,a+s},{c-s,a+2*s},{c,a+2*s},{c,d-2*s},{c-s,d-2*s},{c-s,d-s},{c-2*s,d-s},{c-2*s,d},{a+2*s,d},{a+2*s,d-s},{a+s,d-s},{a+s,d-2*s},{a,d-2*s},{a,a+2*s},{a+s,a+2*s},{a+s,a+s},{a+2*s,a+s},{a+2*s,a}},w,k);
    }
    // A fan: ribs from one point, closed by scallops.
    static void fan(Brush& b,float x,float y,float r,int n,unsigned rib,unsigned fill,float w=4,float half=pi*.5f){
        if(fill)for(int i=0;i<n;i++){float a=mix(-half,half,i/float(n)),c=mix(-half,half,(i+1)/float(n)),m=(a+c)*.5f;b.shape({{x,y},{x+r*sinf(a),y+r*cosf(a)},{x+r*1.09f*sinf(m),y+r*1.09f*cosf(m)},{x+r*sinf(c),y+r*cosf(c)}},fill,false,0,0);}
        for(int i=0;i<=n;i++){float a=mix(-half,half,i/float(n));b.line({{x,y},{x+r*sinf(a),y+r*cosf(a)}},w,rib);}
        for(int i=0;i<n;i++){float a=mix(-half,half,i/float(n)),c=mix(-half,half,(i+1)/float(n)),m=(a+c)*.5f;b.line({{x+r*sinf(a),y+r*cosf(a)},{x+r*1.09f*sinf(m),y+r*1.09f*cosf(m)},{x+r*sinf(c),y+r*cosf(c)}},w,rib,true);}
    }
    static void rays(Brush& b,float x,float y,float r,int n,unsigned a,unsigned c,float from=0,float to=tau){
        for(int i=0;i<n;i++){float p=mix(from,to,i/float(n)),q=mix(from,to,(i+1)/float(n));b.shape({{x,y},{x+r*sinf(p),y+r*cosf(p)},{x+r*sinf(q),y+r*cosf(q)}},i&1?a:c,false,0,0);}
    }
    // A brass plate, engraved.
    int brass(NSString* s,int w,int h,float size,NSString* font=nil){return sheet(w,h,[=](Brush& b){b.fade(0,0,b.w,b.h,0xb98434,0xf0cd78);keyline(b,9,4,0x6b4313);keyline(b,17,1.6f,0x6b4313);set(b,s,b.w/2,b.h/2-size*.36f,size,0x3b2208,b.w-56,font?font:deco());});}
    int tag(NSString* s,unsigned ground,unsigned k,int w,int h){return cut(w,h,[=](Brush& b){b.shape({{4,h*.5f},{26,4},{b.w-26,4},{b.w-4,h*.5f},{b.w-26,b.h-4},{26,b.h-4}},ground,false,6,0);set(b,s,b.w/2,h*.25f,h*.66f,k,b.w-80,deco());});}
    // Someone in the bucket chain: poster people, flat shapes with one light.
    static void person(Brush& b,unsigned coat,unsigned skirt,unsigned skin,unsigned hair,int hat,unsigned hatK,bool dress,bool beard=false){
        const float x=170;
        // legs
        if(dress){b.shape({{x-62,150},{x+62,150},{x+84,40},{x-84,40}},skirt,false,4,.10f);b.box(x-40,6,26,40,skin,3,.1f);b.box(x+14,6,26,40,skin,3,.1f);}
        else{b.shape({{x-54,190},{x+54,190},{x+60,14},{x+10,14},{x,120},{x-10,14},{x-60,14}},skirt,false,4,.10f);}
        b.box(x-68,2,58,18,INK,3,0);b.box(x+10,2,58,18,INK,3,0);
        // body
        b.shape({{x-66,140},{x+66,140},{x+78,330},{x+46,366},{x-46,366},{x-78,330}},coat,false,4,.12f);
        b.shape({{x-18,366},{x+18,366},{x,300}},IVORY,false,3,0);
        // the arms reach left and right, for the pail coming and the pail going
        b.shape({{x+52,350},{x+78,330},{x+134,262},{x+112,244},{x+52,296}},coat,false,4,.1f);b.disc(x+126,248,17,skin,3,0);
        b.shape({{x-52,350},{x-78,330},{x-134,262},{x-112,244},{x-52,296}},coat,false,4,.1f);b.disc(x-126,248,17,skin,3,0);
        // head
        b.box(x-17,356,34,34,skin,0,.18f);
        b.disc(x,430,52,hair,3,0);b.shape({{x-42,440},{x-38,402},{x-14,378},{x+14,378},{x+38,402},{x+42,440},{x+30,462},{x-30,462}},skin,true,3,.06f);
        for(float e:{-16.f,16.f}){b.disc(x+e,428,5,INK,0,0);b.line({{x+e-9,443},{x+e+9,446}},3.4f,hair==0xe8e4dc?0x8a8680:INK);}
        b.line({{x,430},{x+5,414},{x-2,411}},2.6f,0x7a4a34);b.line({{x-13,400},{x,395},{x+13,400}},3.6f,0x8a2f28,true);
        if(beard)b.shape({{x-40,418},{x-22,404},{x,406},{x+22,404},{x+40,418},{x+30,382},{x,362},{x-30,382}},hair,true,3,.08f);
        if(hat==1){b.shape({{x-76,456},{x+76,456},{x+70,468},{x+44,472},{x+38,508},{x-38,508},{x-44,472},{x-70,468}},hatK,false,4,.12f);}            // a felt hat
        if(hat==2){b.shape({{x-50,452},{x+50,452},{x+56,500},{x+22,524},{x-26,522},{x-58,496}},hatK,true,4,.1f);b.box(x-50,448,100,16,IVORY,3,0);}       // a cook
        if(hat==3){b.shape({{x-58,430},{x-52,484},{x,508},{x+52,484},{x+58,430},{x+44,404},{x+44,456},{x-44,456},{x-44,404}},hatK,true,4,.1f);}          // a headscarf
        if(hat==4){b.shape({{x-84,446},{x+84,446},{x+78,460},{x+54,466},{x+46,500},{x+14,520},{x-14,520},{x-46,500},{x-54,466},{x-78,460}},hatK,true,4,.08f);b.box(x-9,470,18,46,IVORY,3,0);b.disc(x,476,17,IVORY,3,0);}  // a fire helmet
        if(hat==5){b.shape({{x-48,452},{x+48,452},{x+46,488},{x-46,488}},hatK,false,4,.05f);b.box(x-8,460,16,24,RED,0,0);b.box(x-14,466,28,12,RED,0,0);}  // a nurse
        if(hat==6){b.shape({{x-56,450},{x+62,450},{x+88,462},{x+50,472},{x+40,498},{x-40,498},{x-56,470}},hatK,true,4,.1f);}                                // a cloth cap
    }

    AlarmArt(){
        white=sheet(48,48,[](Brush& b){b.box(0,0,48,48,0xffffff,0,0);});
        // ================================================================ the room
        panel=sheet(520,1200,[](Brush& b){
            b.fade(0,0,520,1200,0x1c5a4e,0x2f8070);
            keyline(b,18,6,GOLD);keyline(b,32,2,GOLD);
            for(int j=0;j<4;j++){float y=70+j*236;fan(b,260,y,196,9,j&1?0x3f9684:0x4aa391,0,3);fan(b,260,y,120,9,0x3f9684,0,2.4f);}
            // a lacquer heron and reeds, in gold line
            fan(b,260,1010,150,11,GOLD,0x246a5c,4);b.disc(260,1010,22,GOLD,0,0);
            for(float s:{-1.f,1.f})for(int i=0;i<4;i++)b.line({{260+s*(150+i*20),70},{260+s*(150+i*20),760-i*90.f}},4-i*.6f,GOLD);
        });
        cove=sheet(1500,330,[](Brush& b){
            b.fade(0,0,1500,330,0xe6d3ab,0xf7ecd4);
            for(int k=0;k<5;k++)fan(b,150+300*k,24,250,13,0xc79c48,k&1?0xeedcb6:0xf2e4c4,4);
            b.box(0,0,1500,16,GOLD,0,0);b.box(0,24,1500,5,DARKGOLD,0,0);b.box(0,310,1500,8,GOLD,0,0);
        });
        header=sheet(1500,720,[](Brush& b){
            b.box(0,0,1500,720,INK,0,0);
            const unsigned ray[3]={0x8a6424,0x241d1c,0xd4a64a};
            for(int i=0;i<45;i++){float p=mix(-pi/2,pi/2,i/45.f),q=mix(-pi/2,pi/2,(i+1)/45.f);b.shape({{750,20},{750+(i%3==2?660:600)*sinf(p),20+(i%3==2?660:600)*cosf(p)},{750+(i%3==2?660:600)*sinf(q),20+(i%3==2?660:600)*cosf(q)}},ray[i%3],false,0,0);}
            for(auto [r,k]:{std::pair{330.f,(unsigned)INK},std::pair{318.f,(unsigned)GOLD},std::pair{306.f,(unsigned)DEEP},std::pair{214.f,(unsigned)GOLD},std::pair{204.f,(unsigned)INK},std::pair{120.f,(unsigned)GOLD}}){vector<Pair> q;for(int i=0;i<=40;i++){float a=mix(-pi/2,pi/2,i/40.f);q.push_back({750+r*sinf(a),20+r*cosf(a)});}b.shape(q,k,false,0,0);}
            for(int i=0;i<=12;i++){float a=mix(-pi/2,pi/2,i/12.f);b.line({{750+218*sinf(a),20+218*cosf(a)},{750+304*sinf(a),20+304*cosf(a)}},5,GOLD);}
            for(int s:{-1,1})for(int i=0;i<4;i++)b.box(750+s*(700-i*38)-7,20,14,430-i*96.f,GOLD,0,0);
            b.box(0,0,1500,22,GOLD,0,0);
        });
        floor=sheet(1508,1000,[](Brush& b){
            b.box(0,0,1508,1000,0x141318,0,0);
            const float x=754,y=430;
            for(int i=0;i<48;i++){float a=i*tau/48;if(i&1)b.shape({{x+250*sinf(a),y+190*cosf(a)},{x+1300*sinf(a-.030f),y+990*cosf(a-.030f)},{x+1300*sinf(a+.030f),y+990*cosf(a+.030f)}},0x2a2730,false,0,0);}
            for(auto [r,k]:{std::pair{560.f,(unsigned)GOLD},std::pair{548.f,0x141318u},std::pair{470.f,(unsigned)GOLD},std::pair{462.f,(unsigned)IVORY},std::pair{352.f,(unsigned)GOLD},std::pair{344.f,(unsigned)DEEP}}){b.tone(k);CGContextFillEllipseInRect(b.c,CGRectMake(x-r,y-r*.76f,2*r,2*r*.76f));}
            for(int i=0;i<32;i++){float a=i*tau/32;b.shape({{x+352*sinf(a),y+268*cosf(a)},{x+462*sinf(a+tau/64),y+351*cosf(a+tau/64)},{x+352*sinf(a+tau/32),y+268*cosf(a+tau/32)}},INK,false,0,0);}
            for(int i=0;i<24;i++){float a=i*tau/24;b.shape({{x,y},{x+330*sinf(a),y+251*cosf(a)},{x+330*sinf(a+tau/24),y+251*cosf(a+tau/24)}},i&1?JADE:DEEP,false,0,0);}
            b.tone(IVORY);CGContextFillEllipseInRect(b.c,CGRectMake(x-96,y-73,192,146));b.tone(CORAL);CGContextFillEllipseInRect(b.c,CGRectMake(x-74,y-56,148,112));
        });
        window_=sheet(560,1280,[](Brush& b){
            b.fade(0,0,560,1280,0x24507a,0x0b1730);
            Dice d{12};d();for(int i=0;i<70;i++)b.disc(560*d(),420+860*d(),1.2f+2.4f*d(),0xf6e9c8,0,0);
            b.disc(400,1040,62,0xf8efd4,0,0);b.disc(426,1060,56,0x142a4c,0,0);
            // the city, and all its windows lit
            for(int i=0;i<9;i++){float w=52+30*d(),x=i*66-12,h=170+330*d();b.box(x,0,w,h,i&1?0x0c1626:0x111f35,0,0);if(i%3==1)b.shape({{x+w*.2f,h},{x+w*.8f,h},{x+w*.62f,h+44},{x+w*.5f,h+110},{x+w*.38f,h+44}},0x111f35,false,0,0);
                for(float yy=24;yy<h-20;yy+=30)for(float xx=x+9;xx<x+w-12;xx+=17)if(d()<.42f)b.box(xx,yy,8,14,d()<.8f?0xf2c566:0xf8e6b0,0,0);}
            for(float x:{187.f,373.f})b.box(x-5,0,10,1280,0x2a1c14,0,0);for(float y:{320.f,640.f,960.f})b.box(0,y-5,560,10,0x2a1c14,0,0);
        });
        palm=cut(900,940,[](Brush& b){
            for(int i=0;i<13;i++){float a=mix(-1.75f,1.75f,i/12.f),r=390+40*((i*5)%3);
                vector<Pair> rib;for(int k=0;k<=10;k++){float u=k/10.f;rib.push_back({450+r*u*sinf(a),200+r*u*1.45f*cosf(a*.72f)*(1-.40f*u*u*fabsf(sinf(a)))-120*u*u*u*fabsf(sinf(a))});}
                for(int k=2;k<=10;k++){Pair p=rib[k],q=rib[k-1];float dx=p.x-q.x,dy=p.y-q.y,l=hypotf(dx,dy);dx/=l;dy/=l;float w=88*sinf(pi*(.10f+.86f*k/10.f));
                    for(int s:{-1,1})b.shape({{q.x,q.y},{p.x+s*-dy*w-dx*8+dx*34,p.y+s*dx*w-dy*8+dy*34-10},{p.x,p.y}},(i+k)&1?0x2f7a4a:0x23623c,false,2,0);}
                b.line(rib,7,0x16402a,true);}
            b.shape({{430,0},{470,0},{462,230},{438,230}},0x7a5030,false,5,.2f);
        });
        // a brass fire screen, the shape of a peacock's tail
        screen=cut(700,520,[](Brush& b){
            b.box(90,6,520,34,GOLD,5,.1f);
            for(int i=0;i<13;i++){float a=mix(-1.36f,1.36f,i/12.f);b.shape({{350,36},{350+430*sinf(a-.10f),36+430*cosf(a-.10f)},{350+466*sinf(a),36+466*cosf(a)},{350+430*sinf(a+.10f),36+430*cosf(a+.10f)}},i&1?0xe2b75c:0xc18f38,true,4,0);b.disc(350+396*sinf(a),36+396*cosf(a),20,DEEP,4,0);b.disc(350+396*sinf(a),36+396*cosf(a),9,CORAL,0,0);}
            b.disc(350,40,60,GOLD,5,.08f);
        });
        // ---------------------------------------------------------------- the dial over the mantelpiece
        dial=cut(1000,1000,[](Brush& b){
            b.disc(500,500,492,IVORY,0,0);b.disc(500,500,470,0xefe0bd,0,0);b.disc(500,500,452,IVORY,0,0);
            auto at=[](float p,float r){float a=(-120+240*p/100)*deg;return Pair{500+r*sinf(a),500+r*cosf(a)};};
            // the scale runs from ivory to red
            for(int i=0;i<50;i++){V c=mix(rgb(0xe8c98a),rgb(0xb8241c),i/49.f);unsigned k=(unsigned(powf(c.x,1/2.2f)*255)<<16)|(unsigned(powf(c.y,1/2.2f)*255)<<8)|unsigned(powf(c.z,1/2.2f)*255);
                b.shape({at(i*2,330),at(i*2,392),at(i*2+2.05f,392),at(i*2+2.05f,330)},k,false,0,0);}
            for(int p=0;p<=100;p+=5)b.line({at(p,p%10?372:356),at(p,404)},p%10?4:7,INK);
            for(int p:{0,10,20,50,100}){Pair q=at(p,p==100||p==0?276:272);b.text([NSString stringWithFormat:@"%d",p],q.x,q.y-25,p==10||p==20?64:72,p>=50?RED:INK,deco(),0,1);}
            b.text(@"%",500,612,64,INK,deco(),0,1);
            set(b,@"THE CHANCE",500,236,62,INK,420,deco());set(b,@"A.I. KILLS US ALL",500,162,62,RED,520,deco());
        });
        tagAloud=tag(@"OUT LOUD",INK,IVORY,460,130);
        tagReally=tag(@"REALLY",RED,IVORY,400,130);
        // ---------------------------------------------------------------- the pictures on the wall
        auto smallCar=[](Brush& b,float x,float y,float s){b.on(x,y,s,0,[&]{b.shape({{0,30},{20,80},{120,96},{170,160},{270,160},{300,96},{390,86},{400,30}},CORAL,false,6,.1f);b.shape({{178,100},{190,146},{256,146},{270,100}},0xbfe0e4,false,4,0);b.disc(90,30,40,INK,4,0);b.disc(90,30,20,GOLD,0,0);b.disc(310,30,40,INK,4,0);b.disc(310,30,20,GOLD,0,0);});};
        mini[0]=sheet(600,440,[=](Brush& b){b.fade(0,0,600,440,0xf0c37a,0xe9845a);rays(b,300,150,520,24,0xf2cf8c,0xeba067,-pi/2,pi/2);b.box(0,0,600,120,0x4a3a3c,0,0);b.box(420,96,70,210,RED,5,.1f);b.disc(455,336,42,IVORY,5,.05f);b.box(434,210,42,46,IVORY,3,0);smallCar(b,40,92,.85f);});
        mini[1]=sheet(600,440,[](Brush& b){b.fade(0,0,600,440,0x16364e,0x0c1428);Dice d{5};d();for(int i=0;i<60;i++)b.disc(600*d(),170+270*d(),1.3f+2*d(),0xf6e9c8,0,0);
            b.on(290,120,1,.10f,[&]{b.shape({{-270,60},{250,60},{210,-30},{-230,-30}},0x101014,false,5,0);b.box(-190,60,360,46,IVORY,5,.05f);for(float x:{-140.f,-50.f,40.f,130.f})b.shape({{x-22,106},{x+22,106},{x+16,190},{x-24,190}},CORAL,false,5,.1f);for(int i=0;i<16;i++)b.disc(-175+i*22,82,6,0xf2c566,0,0);});
            for(int j=0;j<3;j++){vector<Pair> q={{-10,-10}};for(int i=0;i<=24;i++)q.push_back({i*26.f-10,96-j*32.f+13*sinf(i*1.05f+j*2)});q.push_back({620,-10});b.shape(q,j==0?0x1d4a66:j==1?0x173c55:0x112e44,false,3,0);}});
        mini[2]=sheet(600,440,[](Brush& b){b.fade(0,0,600,440,0x6a5a6a,0x23283c);for(int i=0;i<5;i++){b.box(i*126-20,0,106,150+40*(i%3),i&1?0x3c4152:0x474c5e,4,0);for(int y=0;y<4;y++)for(int x=0;x<4;x++)if((x*3+y*5+i)%3)b.box(i*126-10+x*23,20+y*34,13,18,0xf2c566,0,0);}
            for(int i=0;i<12;i++){float a=i*tau/12;b.line({{390,250},{390+130*cosf(a),250+130*sinf(a)}},4,0xd9b76a);b.disc(390+130*cosf(a),250+130*sinf(a),15,CORAL,3,0);}b.line({{390,250},{340,90}},8,0xd9b76a);b.line({{390,250},{440,90}},8,0xd9b76a);
            Dice d{8};d();for(int i=0;i<60;i++)b.disc(600*d(),440*d(),2+3*d(),0xe8e4dc,0,0);});
        mini[3]=sheet(600,440,[](Brush& b){b.fade(0,0,600,440,0xbcd8d8,0xf2efe2);b.box(0,0,600,90,0x5f8d8c,0,0);b.box(70,80,200,230,0xe3f2f0,7,0);b.on(170,176,1,0,[&]{for(int i=0;i<9;i++){float a=i*tau/9;b.line({{0,0},{58*cosf(a),58*sinf(a)}},4,CORAL);b.disc(58*cosf(a),58*sinf(a),10,CORAL,3,0);}b.disc(0,0,24,CORAL,4,0);});
            b.line({{230,110},{300,60},{370,64},{420,130}},9,INK,true);b.box(410,80,130,260,0x3c5a78,7,.1f);for(int i=0;i<4;i++)b.box(426,104+i*58,98,42,0x5f82a4,3,0);});
        plate[0]=brass(@"1921 · LEADED GASOLINE",1080,150,96);plate[1]=brass(@"1912 · THE TITANIC",1080,150,96);
        plate[2]=brass(@"1986 · CHERNOBYL",1080,150,96);plate[3]=brass(@"TODAY · A.I.",1080,150,96);
        smallPlate[0]=brass(@"1921",240,84,64);smallPlate[1]=brass(@"1912",240,84,64);smallPlate[2]=brass(@"1986",240,84,64);smallPlate[3]=brass(@"TODAY",240,84,60);
        news=sheet(780,960,[](Brush& b){
            b.box(0,0,780,960,0xf4ebd6,0,0);
            set(b,@"The Evening Hush",390,846,84,INK,700,@"Didot-Bold");
            b.box(30,820,720,5,INK,0,0);b.box(30,808,720,2.5f,INK,0,0);
            set(b,@"THE PEOPLE",390,690,116,INK,700);set(b,@"BUILDING A.I. SAY",390,580,116,INK,700);
            set(b,@"IT COULD",390,448,150,RED,700);set(b,@"KILL US ALL",390,310,150,RED,700);
            b.box(30,282,720,3,INK,0,0);
            set(b,@"(just a teeny chance)",390,218,62,INK,700,@"Didot-Italic");
            b.box(30,190,720,3,INK,0,0);
            for(int c=0;c<3;c++)for(int i=0;i<9;i++)b.box(34+c*246,166-i*17,c==2&&i>5?120:220,6,0x9a9184,0,0);
        });
        poster=sheet(1000,1300,[](Brush& b){
            b.fade(0,0,1000,1300,0x1d5a72,0x0f2540);rays(b,500,560,1000,36,0x1a4a63,0x163e57,-pi/2,pi/2);
            stepped(b,24,22,7,GOLD);
            set(b,@"ONLY",500,1100,150,IVORY,760,deco());set(b,@"1 SHIP IN 10",500,936,180,GOLD,860,deco());set(b,@"SINKS!",500,772,180,CORAL,760,deco());
            // ten little liners, and one of them going down
            for(int i=0;i<10;i++){float x=150+(i%5)*175,y=490-(i/5)*200;bool lost=i==7;
                b.on(x,y+(lost?-14:0),1,lost?-.55f:0,[&]{b.shape({{-66,14},{66,14},{50,-24},{-54,-24}},lost?RED:INK,false,4,0);b.box(-44,14,86,16,IVORY,3,0);for(float s:{-22.f,8.f})b.box(s,30,16,26,CORAL,3,0);});
                vector<Pair> q={{x-82,y-46}};for(int k=0;k<=8;k++)q.push_back({x-82+k*20.5f,y-14+7*sinf(k*pi*.5f)});q.push_back({x+82,y-46});b.shape(q,0x2f86a0,false,0,0);}
            b.box(110,96,780,96,CORAL,6,0);set(b,@"BOOK EARLY!",500,116,78,IVORY,700,deco());
        });
        // ================================================================ 1921
        garage=sheet(1500,780,[](Brush& b){
            b.fade(0,0,1500,780,0xf3cf8a,0xe57f56);rays(b,980,230,1300,40,0xf5d79a,0xeda56c,-pi/2,pi/2);
            Dice d{3};d();
            for(int i=0;i<11;i++){float w=110+50*d(),h=200+260*d(),x=i*145-30;b.box(x,150,w,h,i&1?0xc9694f:0xb75a48,0,0);for(float y=180;y<140+h;y+=46)for(float xx=x+14;xx<x+w-22;xx+=30)b.box(xx,y,14,24,0xf6d28a,0,0);}
            // the filling station
            b.box(60,120,560,330,IVORY,6,.06f);b.box(40,440,600,56,JADE,6,.04f);b.box(40,496,600,16,GOLD,4,0);
            set(b,@"FILLING STATION",340,452,40,IVORY,540,deco());
            b.box(110,120,190,240,0x33515a,6,.1f);for(int i=1;i<5;i++)b.line({{110,120+i*48.f},{300,120+i*48.f}},4,0x24393f);
            b.box(360,220,200,150,0xbfe0e4,6,.05f);b.line({{460,220},{460,370}},5);b.line({{360,295},{560,295}},5);
            b.box(0,0,1500,130,0x5a4a4c,0,0);b.box(0,124,1500,10,0xd9c49a,0,0);
        });
        car=cut(1000,460,[](Brush& b){
            // A roadster: a long bonnet, a rumble seat, and far too much chrome.
            b.shape({{40,120},{36,190},{90,232},{400,262},{440,330},{470,330},{474,268},{690,268},{740,250},{900,226},{958,170},{960,120}},CORAL,true,7,.10f);
            b.shape({{436,330},{452,412},{470,414},{474,268},{444,268}},0xbfe0e4,false,6,0);b.line({{452,416},{474,416}},9,GOLD);
            b.shape({{486,268},{500,320},{590,330},{604,268}},0x7a3a2a,true,6,.1f);b.shape({{640,266},{660,300},{740,300},{752,252}},0x7a3a2a,true,6,.1f);
            for(int i=0;i<9;i++)b.line({{150+i*26.f,150},{158+i*26.f,238}},5,0x9a3426);
            b.box(30,112,30,96,GOLD,6,.05f);b.disc(60,238,32,GOLD,6,.05f);b.disc(54,238,20,IVORY,3,0);
            b.shape({{100,110},{120,190},{230,212},{330,176},{380,116},{680,116},{720,190},{820,214},{910,180},{930,110}},0x2a2428,true,7,.05f);
            b.box(330,96,400,22,GOLD,5,0);b.box(16,96,70,20,GOLD,5,0);b.box(918,96,66,20,GOLD,5,0);
        });
        wheel_=cut(250,250,[](Brush& b){b.disc(125,125,117,0x201c22,6,0);b.disc(125,125,88,IVORY,5,0);b.disc(125,125,70,CORAL,4,0);for(int i=0;i<14;i++){float a=i*tau/14;b.line({{125,125},{125+68*cosf(a),125+68*sinf(a)}},5,GOLD);}b.disc(125,125,22,GOLD,5,.05f);});
        bang=cut(520,360,[](Brush& b){star(b,260,180,252,150,13,GOLD,.1f,8);star(b,260,180,206,120,13,IVORY,.1f,0);set(b,@"BANG!",260,128,124,RED,330,deco());});
        note=cut(150,220,[](Brush& b){b.disc(46,40,34,DEEP,5,0,.78f);b.box(68,40,12,150,DEEP,4,0);b.shape({{74,190},{130,150},{126,110},{116,140},{74,150}},DEEP,true,4,0);});
        labelLead=sheet(300,210,[](Brush& b){b.box(0,0,300,210,IVORY,0,0);keyline(b,10,6,RED);set(b,@"LEAD",150,58,120,RED,250,deco());});
        labelGas=sheet(420,130,[](Brush& b){b.box(0,0,420,130,IVORY,0,0);keyline(b,9,5,RED);set(b,@"GASOLINE",210,36,76,RED,360,deco());});
        poison=sheet(620,420,[](Brush& b){b.box(0,0,620,420,IVORY,0,0);keyline(b,16,9,RED);set(b,@"LEAD IS",310,236,140,INK,520);set(b,@"POISON",310,66,170,RED,520);});
        unproven=sheet(620,420,[](Brush& b){b.box(0,0,620,420,GOLD,0,0);keyline(b,16,9,INK);set(b,@"NOT",310,236,140,INK,520);set(b,@"PROVEN!",310,66,170,INK,530);});
        report=sheet(640,820,[](Brush& b){b.box(0,0,640,820,0xf7efdc,0,0);b.box(0,690,640,130,JADE,0,0);set(b,@"DOCTOR’S REPORT",320,724,74,IVORY,560,deco());for(int i=0;i<6;i++)b.box(50,610-i*24,i==5?260:540,6,0xb5ab98,0,0);b.box(50,440,540,3,INK,0,0);b.box(50,230,540,3,INK,0,0);b.box(50,40,540,3,INK,0,0);});
        stampOne=cut(600,190,[](Brush& b){b.shape({{8,14},{592,14},{592,176},{8,176}},0xf7dcd0,false,0,0);b.line({{16,22},{584,22},{584,168},{16,168},{16,22}},9,RED);set(b,@"LEAD POISONING",300,82,76,RED,530);set(b,@"1923",300,34,50,RED,400);});
        stampTwo=cut(600,190,[](Brush& b){b.shape({{8,14},{592,14},{592,176},{8,176}},0xf7dcd0,false,0,0);b.line({{16,22},{584,22},{584,168},{16,168},{16,22}},9,RED);set(b,@"LEAD POISONING",300,82,76,RED,530);set(b,@"AGAIN!",300,34,50,RED,400);});
        flash=cut(500,500,[](Brush& b){star(b,250,250,244,70,12,0xfff6dc,0,0);});
        // ================================================================ 1912
        sea=sheet(1500,780,[](Brush& b){b.fade(0,0,1500,780,0x1c4a68,0x0a1226);Dice d{77};d();for(int i=0;i<330;i++){float s=d();b.disc(1500*d(),250+530*d(),.9f+2.6f*s*s,s>.8f?0xfff1cc:0xd6dcea,0,0);}});
        liner=cut(1500,1000,[](Brush& b){
            // The bright side of the ship: two decks of windows and four funnels.
            for(int i=0;i<4;i++){float x=190+i*330;b.shape({{x-66,560},{x+66,560},{x+46,930},{x-86,930}},0xd98a45,false,7,.14f);b.shape({{x-81,930},{x+46,930},{x+43,984},{x-90,984}},INK,false,7,0);}
            b.box(20,20,1460,560,0xf3ead6,8,.04f);b.box(20,300,1460,18,GOLD,4,0);b.box(20,560,1460,24,GOLD,5,0);
            for(int j=0;j<2;j++)for(int i=0;i<11;i++){float x=70+i*127,y=80+j*280;auto arch=[&](float g,unsigned k){vector<Pair> q={{x-g,y-g},{x+82+g,y-g},{x+82+g,y+120}};for(int n=0;n<=8;n++){float a=n*pi/8;q.push_back({x+41+(41+g)*cosf(a),y+120+(41+g)*sinf(a)});}b.shape(q,k,false,0,0);};arch(9,0x7a5a2c);arch(0,0xffd98a);b.line({{x+41,y},{x+41,y+160}},4,0x9a6d22);b.line({{x,y+74},{x+82,y+74}},4,0x9a6d22);}
        });
        boat=cut(1000,330,[](Brush& b){
            b.shape({{20,270},{980,270},{900,120},{790,46},{220,46},{100,120}},0xf3ead6,true,8,.12f);
            for(int i=1;i<4;i++)b.line({{60+i*30.f,270-i*56.f},{940-i*30.f,270-i*56.f}},5,0xb09a70);
            b.box(16,262,968,26,0x8a5a30,6,.1f);set(b,@"ROOM FOR 65",500,128,84,DEEP,560,deco());
        });
        wave=cut(1500,240,[](Brush& b){vector<Pair> q={{4,4}};for(int i=0;i<=60;i++){float u=i/60.f;q.push_back({4+u*1492,150+58*powf(fabsf(sinf(u*pi*7)),.7f)});}q.push_back({1496,4});b.shape(q,0x1f5674,false,6,0);
            for(int k=0;k<7;k++){float x=4+(k+.5f)*1492/7;for(int j=0;j<3;j++){vector<Pair> r;for(int i=0;i<=10;i++){float a=mix(-1.2f,1.2f,i/10.f);r.push_back({x+(86-j*24)*sinf(a),70+(100-j*28)*cosf(a)});}b.line(r,6-j,j?0x5a9ab0:0xbfe0e4,true);}}});
        berg=cut(620,560,[](Brush& b){b.shape({{10,10},{70,190},{150,250},{210,430},{290,540},{350,470},{420,480},{470,310},{560,220},{610,10}},0xd6e6ec,false,7,.08f);b.shape({{290,540},{300,300},{230,170},{260,10},{610,10},{560,220},{470,310},{420,480},{350,470}},0x9fc0d0,false,0,.08f);});
        pass=sheet(640,400,[](Brush& b){b.box(0,0,640,400,IVORY,0,0);b.box(0,296,640,104,DEEP,0,0);keyline(b,14,5,GOLD);set(b,@"BOARDING PASS",320,326,66,IVORY,560,deco());set(b,@"BACK ON BOARD",320,222,78,INK,560,deco());set(b,@"TOMORROW MORNING",320,138,68,CORAL,560,deco());});
        // ================================================================ 1986
        town=sheet(1500,780,[](Brush& b){
            b.fade(0,0,1500,780,0x7a5f6e,0x1a2036);
            // the reactor on the horizon, and a faint blue light standing over it
            b.shape({{1090,150},{1120,150},{1150,780},{1060,780}},0x4a6a96,false,0,0);b.shape({{1100,150},{1112,150},{1124,780},{1088,780}},0x7aa2c8,false,0,0);
            b.box(980,130,260,120,0x15182a,0,0);b.box(1080,250,22,130,0x15182a,0,0);for(float y:{290.f,330.f})b.box(1080,y,22,12,0xa8352a,0,0);b.shape({{1040,250},{1070,280},{1100,262},{1130,290},{1170,250}},0xe0604a,false,0,0);
            Dice d{21};d();
            for(int i=0;i<8;i++){float x=i*195-30,w=170,h=250+130*d();if(i>=5&&i<=6)h*=.42f;b.box(x,0,w,h,i&1?0x3a3f54:0x454a60,0,0);b.box(x,h-10,w,10,0x565c74,0,0);
                for(float y=26;y<h-34;y+=44)for(int k=0;k<5;k++)if(d()<.62f)b.box(x+16+k*30,y,17,25,d()<.75f?0xf2c566:0xf7e2ae,0,0);}
        });
        wheelBig=cut(1000,1000,[](Brush& b){
            for(int i=0;i<16;i++){float a=i*tau/16;b.line({{500,500},{500+430*cosf(a),500+430*sinf(a)}},9,0xd9b76a);}
            for(float r:{430.f,395.f}){vector<Pair> q;for(int i=0;i<=64;i++)q.push_back({500+r*cosf(i*tau/64),500+r*sinf(i*tau/64)});b.line(q,11,0xd9b76a);}
            for(int i=0;i<16;i++){float a=i*tau/16;b.disc(500+438*cosf(a),500+438*sinf(a),40,i&1?0xe8b84a:0xd99a34,6,.08f);}
            b.disc(500,500,44,0xd9b76a,7,.05f);
        });
        meter=sheet(520,420,[](Brush& b){b.box(0,0,520,420,IVORY,0,0);keyline(b,12,6,INK);
            auto at=[](float p,float r){float a=(-62+124*p)*deg;return Pair{260+r*sinf(a),70+r*cosf(a)};};
            for(int i=0;i<30;i++)b.shape({at(i/30.f,232),at(i/30.f,282),at((i+1)/30.f,282),at((i+1)/30.f,232)},i<10?JADE:i<19?GOLD:RED,false,0,0);
            for(int i=0;i<=10;i++)b.line({at(i/10.f,226),at(i/10.f,292)},5,INK);
            set(b,@"RADIATION",260,20,56,INK,430,deco());});
        emotional=cut(900,360,[](Brush& b){b.shape({{14,40},{886,14},{886,320},{14,346}},0xf7dcd0,false,0,0);b.line({{26,52},{874,26},{874,308},{26,334},{26,52}},12,RED);set(b,@"HIGHLY",450,196,130,RED,700);set(b,@"EMOTIONAL!",450,66,130,RED,790);});
        radio=sheet(760,900,[](Brush& b){
            b.fade(0,0,760,900,0x5a2f18,0x9a5a2c);
            for(int i=0;i<7;i++){float x=150+i*76.f;b.box(x-26,360,52,440-24*abs(i-3)*2,0xe6c890,5,0);for(int k=0;k<28;k++)b.line({{x-24,366+k*13.f},{x+24,366+k*13.f}},2,0xb8935a);}
            b.box(140,170,480,140,0xffd98a,7,0);for(int i=0;i<=16;i++)b.line({{170+i*26.f,196},{170+i*26.f,i%4?216.f:236.f}},4,INK);set(b,@"ON AIR",380,240,52,RED,380,deco());
            for(float x:{190.f,380.f,570.f}){b.disc(x,90,42,GOLD,6,.08f);b.disc(x,90,22,0x5a2f18,4,0);}
        });
        balloon=cut(900,560,[](Brush& b){b.shape({{40,320},{70,480},{250,546},{640,546},{840,480},{872,320},{800,180},{560,140},{330,140},{180,20},{210,150},{90,200}},IVORY,true,9,0);set(b,@"AT LEAST",450,382,120,INK,680,deco());set(b,@"10%",450,196,190,RED,560,deco());});
        // ================================================================ today
        lab=sheet(1500,780,[](Brush& b){
            b.fade(0,0,1500,780,0xc6ddd8,0xf1eee2);
            for(int i=0;i<26;i++)b.line({{i*60.f,170},{i*60.f,780}},2.5f,0xaccbc6);for(int i=0;i<11;i++)b.line({{0,170+i*60.f},{1500,170+i*60.f}},2.5f,0xaccbc6);
            for(int k=0;k<5;k++){float x=40+k*90.f;b.box(x,170,78,430,0x2f5560,5,0);for(int j=0;j<12;j++){b.box(x+10,190+j*33,58,20,0x1d3a44,0,0);for(int i=0;i<4;i++)b.disc(x+18+i*13,200+j*33,3.4f,(i*7+j*5+k)%3?0x7fd6b8:CORAL,0,0);}}
            b.box(0,0,1500,172,0x5f8d8c,0,0);b.box(0,166,1500,8,IVORY,0,0);
        });
        boxSign=brass(@"TEST A.I.",560,130,92);
        firm=sheet(560,1000,[](Brush& b){b.fade(0,0,560,1000,0x2b4a68,0x41688c);b.box(0,860,560,140,INK,0,0);set(b,@"ANOTHER FIRM",280,900,70,IVORY,500,deco());
            b.box(36,640,488,178,0x101822,7,0);for(int j=0;j<3;j++){b.box(36,40+j*200,488,178,0x55799c,7,.05f);b.box(180,96+j*200,200,56,IVORY,5,0);b.disc(280,74+j*200,13,GOLD,4,0);}
        });
        drawer=sheet(488,178,[](Brush& b){b.box(0,0,488,178,0x55799c,0,0);keyline(b,5,6,INK);b.box(94,56,300,76,IVORY,5,0);set(b,@"THE ANSWERS",244,72,58,RED,280,deco());b.disc(244,28,14,GOLD,4,0);});
        answers=sheet(360,460,[](Brush& b){b.box(0,0,360,460,0xfbf5e4,0,0);keyline(b,10,4,INK);set(b,@"THE ANSWERS",180,384,54,RED,310,deco());for(int i=0;i<6;i++){b.disc(54,330-i*54,13,JADE,3,0);b.box(86,324-i*54,220-30*(i%3),10,0x9a9184,0,0);}});
        backSoon=cut(900,640,[](Brush& b){
            // A door card with a paper-doily edge.
            for(int i=0;i<44;i++){float a=i*tau/44,x=450+410*copysignf(powf(fabsf(cosf(a)),.62f),cosf(a)),y=320+280*copysignf(powf(fabsf(sinf(a)),.62f),sinf(a));b.disc(x,y,36,0xfffaf0,4,0);b.disc(x,y,11,0xe9b9ae,0,0);}
            b.shape({{70,60},{830,60},{850,320},{830,580},{70,580},{50,320}},0xfffaf0,true,0,0);
            b.line({{100,90},{800,90},{816,320},{800,550},{100,550},{84,320},{100,90}},5,CORAL,true);
            set(b,@"Back in",450,390,130,INK,600,script());set(b,@"TWO WEEKS",450,210,150,CORAL,640,deco());
            for(float x:{250.f,450.f,650.f})b.shape({{x,118},{x-34,152},{x-30,180},{x-12,186},{x,170},{x+12,186},{x+30,180},{x+34,152}},CORAL,true,0,0);
        });
        // ================================================================ the bridge: magic-lantern slides on black
        danger=sheet(900,520,[](Brush& b){b.box(0,0,900,520,RED,0,0);keyline(b,20,10,IVORY);set(b,@"DANGER",450,250,210,IVORY,780,deco());set(b,@"THIS COULD KILL US ALL",450,104,90,IVORY,760,deco());});
        salary=cut(720,460,[](Brush& b){b.shape({{10,10},{710,10},{710,440},{10,440}},0xe9cf9a,false,7,.05f);b.line({{10,440},{360,190},{710,440}},7);b.disc(360,196,48,RED,6,.08f);set(b,@"SALARY",360,64,110,INK,560,deco());});
        auto night=[](Brush& b){b.fade(0,0,b.w,b.h,0x152a4a,0x0a1020);};
        cure=sheet(700,900,[=](Brush& b){night(b);stepped(b,14,16,5,GOLD);
            rays(b,350,470,430,28,0x24507a,0x1c3f63);
            // a bed, a child sitting up in it, a flower
            b.box(110,170,480,34,0xe8c98a,0,0);b.box(110,120,16,150,0xe8c98a,0,0);b.box(576,120,16,210,0xe8c98a,0,0);
            b.shape({{130,204},{560,204},{540,300},{420,320},{140,290}},0xdfeaf0,true,0,0);
            b.shape({{430,300},{500,300},{510,420},{440,430}},0x7fd6b8,true,0,0);b.disc(474,478,54,0xf0c39a,0,0);b.shape({{420,480},{430,540},{480,552},{530,530},{530,480},{506,512},{450,514}},0x4a2c20,true,0,0);b.line({{456,466},{474,456},{492,466}},6,0x8a2f28,true);
            b.shape({{440,400},{360,440},{350,420},{430,370}},0x7fd6b8,true,0,0);b.line({{350,430},{330,520}},7,0x5fae7a);for(int i=0;i<7;i++){float a=i*tau/7;b.disc(330+24*cosf(a),540+24*sinf(a),17,0xf2846a,0,0);}b.disc(330,540,13,0xffe08a,0,0);
            set(b,@"NO MORE ILLNESS",350,40,58,0xffe2a0,600,deco());});
        stars_=sheet(700,900,[=](Brush& b){night(b);stepped(b,14,16,5,GOLD);
            Dice d{40};d();for(int i=0;i<120;i++)b.disc(40+620*d(),130+720*d(),1.4f+3*d(),0xfff1cc,0,0);
            b.disc(530,690,84,0xf0b46a,0,0);b.line({{400,650},{470,670},{600,712},{660,740}},12,0xffe2a0,true);
            b.on(330,470,1,-.38f,[&]{b.shape({{0,240},{52,130},{58,-80},{-58,-80},{-52,130}},0xf3ead6,true,0,0);b.shape({{58,-10},{110,-110},{58,-80}},CORAL,false,0,0);b.shape({{-58,-10},{-110,-110},{-58,-80}},CORAL,false,0,0);b.disc(0,90,28,0x7fc6e0,0,0);b.disc(0,10,22,0x7fc6e0,0,0);b.shape({{0,240},{38,166},{-38,166}},CORAL,true,0,0);
                b.shape({{-40,-84},{40,-84},{26,-190},{0,-270},{-26,-190}},0xffc65a,true,0,0);b.shape({{-20,-84},{20,-84},{0,-190}},0xfff6dc,true,0,0);});
            set(b,@"THE STARS",350,40,58,0xffe2a0,600,deco());});
        could=sheet(700,900,[=](Brush& b){b.fade(0,0,700,900,0xe89a5a,0x1a2c58);rays(b,350,330,700,30,0xf0b46a,0xe08a56,-pi/2,pi/2);b.tone(0x1a2c58,.35f);CGContextFillRect(b.c,CGRectMake(0,560,700,340));stepped(b,14,16,5,GOLD);
            b.disc(350,330,96,0xfff0c0,0,0);
            for(int i=0;i<7;i++){float x=60+i*92,h=130+90*sinf(i*1.7f+1);b.shape({{x-26,130},{x+26,130},{x+22,130+h},{x,170+h},{x-22,130+h}},i&1?0x2c7a69:0x3c9684,false,0,0);for(int k=0;k<int(h/34);k++)b.box(x-8,146+k*32,16,16,0xfff0c0,0,0);}
            b.shape({{0,0},{700,0},{700,136},{520,160},{350,140},{180,162},{0,136}},0x1f5a4c,true,0,0);
            for(auto [x,s,k]:{std::tuple{270.f,1.f,0xf3ead6u},std::tuple{350.f,1.12f,0xf2846au},std::tuple{424.f,.8f,0x7fd6b8u}})b.on(x,120,s,0,[&]{b.disc(0,92,17,0xf0c39a,0,0);b.shape({{-17,74},{17,74},{24,0},{-24,0}},k,false,0,0);b.line({{-14,62},{-34,24}},8,k);b.line({{14,62},{34,24}},8,k);});
            set(b,@"WHAT WE COULD BE",350,40,58,0xffe2a0,600,deco());});
        toyShip=cut(1000,520,[](Brush& b){b.shape({{16,220},{984,250},{900,20},{120,20}},0x17171c,true,7,.05f);b.shape({{40,214},{960,240},{956,258},{36,232}},GOLD,false,0,0);b.box(200,230,600,70,IVORY,6,.04f);b.box(260,300,470,50,IVORY,6,.04f);for(int i=0;i<13;i++)b.disc(232+i*45,264,10,0xffd98a,0,0);for(float x:{320.f,440.f,560.f,680.f})b.shape({{x-34,350},{x+30,350},{x+20,500},{x-44,500}},CORAL,false,6,.1f);for(int i=0;i<18;i++)b.disc(150+i*42,130,7,0xffd98a,0,0);});
        toyBoat=cut(300,130,[](Brush& b){b.shape({{8,112},{292,112},{250,40},{210,10},{90,10},{50,40}},IVORY,true,6,.08f);b.box(6,104,288,14,0x8a5a30,4,0);b.box(50,56,200,10,CORAL,0,0);});
        globe=cut(700,700,[](Brush& b){b.disc(350,350,338,0x2f86a0,8,.10f);
            for(auto& q:vector<vector<Pair>>{{{180,560},{300,610},{360,540},{300,470},{250,400},{190,440},{120,470}},{{270,380},{350,350},{360,250},{300,130},{260,220},{240,310}},{{430,560},{560,540},{600,430},{520,420},{440,470}},{{430,420},{530,400},{560,300},{490,170},{440,270},{410,350}}})b.shape(q,0x6aa85a,true,6,.10f);
            for(auto& q:vector<vector<Pair>>{{{250,640},{350,668},{450,640},{350,630}},{{270,58},{350,34},{440,60},{350,74}}})b.shape(q,IVORY,true,0,0);});
        // ================================================================ the last words
        freon=sheet(420,320,[](Brush& b){b.box(0,0,420,320,0x7fc6e0,0,0);keyline(b,14,7,DEEP);set(b,@"FREON",210,150,130,DEEP,360,deco());set(b,@"keeps it cool!",210,62,62,DEEP,340,script());});
        sky=sheet(1500,900,[](Brush& b){b.fade(0,0,1500,900,0x2a6a9a,0x081022);Dice d{61};d();for(int i=0;i<200;i++)b.disc(1500*d(),460+440*d(),1+2.2f*d(),0xf6e9c8,0,0);});
        treaty=sheet(900,1160,[](Brush& b){b.box(0,0,900,1160,0xf7ecd2,0,0);stepped(b,22,20,6,DARKGOLD);
            set(b,@"THE WHOLE WORLD",450,990,92,INK,740,deco());set(b,@"AGREES:",450,880,92,INK,740,deco());
            b.on(450,680,1,.07f,[&]{b.box(-330,-90,660,190,RED,8,0);set(b,@"BANNED",0,-54,170,IVORY,600,deco());});
            // everybody signs, in a different hand
            const unsigned ink[4]={0x1f3357,0x8a2f28,0x174d45,0x4a2c60};Dice d{17};d();
            for(int i=0;i<32;i++){float x=90+(i%4)*185,y=480-(i/4)*48;vector<Pair> q;float f=.9f+1.6f*d(),p=d()*6;for(int k=0;k<=14;k++)q.push_back({x+k*10.f,y+(9+7*d())*sinf(k*f+p)});b.line(q,3.4f,ink[int(d()*4)%4],true);}
            set(b,@"1987",450,56,66,DARKGOLD,400,deco());});
        fire=cut(1500,640,[](Brush& b){b.shape({{20,230},{1480,40},{1480,600},{20,410}},RED,false,12,0);b.shape({{60,248},{1440,72},{1440,568},{60,392}},CORAL,false,0,0);
            NSString* s=@"FIRE!";set(b,s,784,170,430,IVORY,1240,deco());});
        crowd[0]=cut(340,540,[](Brush& b){person(b,0x3c6e8a,0x2a2c3a,0xf0c39a,0x4a2c20,1,0x5a4334,false);});
        crowd[1]=cut(340,540,[](Brush& b){person(b,CORAL,0xf3ead6,0x8a5436,INK,3,GOLD,true);});
        crowd[2]=cut(340,540,[](Brush& b){person(b,0xf3ead6,0x5d6068,0xe0a878,INK,2,0xfbf6ea,false);});
        crowd[3]=cut(340,540,[](Brush& b){person(b,0x2c7a69,0x4a382d,0xb98262,0x3a2620,4,0xc4452f,false);});
        crowd[4]=cut(340,540,[](Brush& b){person(b,0x7fb6c8,0xfbf6ea,0xf2caa6,0xb5562a,5,0xfbf6ea,true);});
        crowd[5]=cut(340,540,[](Brush& b){person(b,0x6a4a7a,0x2a2c3a,0x5e3a28,0xe8e4dc,6,0x3a3430,false,true);});
        open();
    }
};
} // namespace jf::numbers
