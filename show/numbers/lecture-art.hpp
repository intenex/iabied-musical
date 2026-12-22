#pragma once
// No. 04, Go Hard: every drawing and every word of its opening and closing, a science lecture in 1962.
// The words painted here are the whole on-screen copy of these two scenes (the read-along is laid over them by the page).
#include "theatre.hpp"
#include "signs.hpp"

namespace jf::numbers {
struct LectureArt:Signs {
    static constexpr unsigned CREAM=0xf6ead0,INK=0x1c1a22,RED=0xd03a2a,TEAL=0x1f7a74,MUSTARD=0xe0a93a,BOARD=0x23483d,CHALK=0xf1efe4,WALNUT=0x5a3420,COPPER=0xc9713c;
    int titleTop,titleLow,plaque,board,wall,wainscot,face,nameplate;
    int copper,sand,lightning,threat,saved;
    int none,escaped,exit_,tower[2],towerHit[2],bubble[4],secret,receipt,hard,number;

    static NSString* chalk(){return @"Chalkduster";}
    // Letters cut from one sheet of card: a thick backing in one colour, the letters on it, a drop of shadow.
    int letters(NSString* s,int w,int h,float size,unsigned ink,unsigned back){
        return cut(w,h,[=](Brush& b){
            NSString* f=heavy();float z=size;NSString* said=Brush::say(s,f,z);float wd=wide(said,f,z);if(wd>w-90)z*=(w-90)/wd;
            const float x=(w-std::min(wd,w-90.f))*.5f,y=h*.5f-z*.36f;
            for(int pass=0;pass<2;pass++){
                auto font=CTFontCreateWithName((__bridge CFStringRef)f,z,nullptr);
                auto str=[[NSAttributedString alloc]initWithString:said attributes:@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)font,(__bridge NSString*)kCTForegroundColorFromContextAttributeName:@YES}];
                auto line=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
                CGContextSaveGState(b.c);b.tone(pass?ink:back);
                CGContextSetTextDrawingMode(b.c,pass?kCGTextFill:kCGTextFillStroke);CGContextSetLineWidth(b.c,pass?0:z*.24f);CGContextSetLineJoin(b.c,kCGLineJoinRound);
                CGContextSetTextMatrix(b.c,CGAffineTransformIdentity);CGContextSetTextPosition(b.c,x,y);CTLineDraw(line,b.c);
                CGContextRestoreGState(b.c);CFRelease(line);CFRelease(font);
            }
        });
    }
    // An enamelled pointer card: a word, a plain-language gloss, and a point on one side.
    int pointer(NSString* s,NSString* gloss,unsigned ground,unsigned k,int side){
        return cut(620,230,[=](Brush& b){
            if(side)b.shape({{12,12},{520,12},{608,115},{520,218},{12,218}},ground,false,7,.05f);else b.shape({{608,12},{100,12},{12,115},{100,218},{608,218}},ground,false,7,.05f);
            const float x=side?272:348;set(b,s,x,112,104,k,450);set(b,gloss,x,44,46,k,470,medium());
        });
    }
    int card(NSString* s,NSString* gloss,int w,int h,unsigned ground,unsigned k,float size,float small){
        return cut(w,h,[=](Brush& b){
            rounded(b,8,8,w-16,h-16,26,ground,7);rounded(b,22,22,w-44,h-44,16,ground,3,k);
            if(gloss){set(b,s,w*.5f,h*.5f-size*.10f,size,k,w-90);set(b,gloss,w*.5f,h*.20f,small,k,w-90,medium());}else set(b,s,w*.5f,h*.5f-size*.36f,size,k,w-90);
        });
    }
    static void tower_(Brush& b,int which,bool hit,NSString* name){
        const unsigned skin=which?0xe9e2d0:0xf2c14e,trim=which?0x3a4a52:0x8a4a22,glass=hit?0xfff0a8:0x4d6b74;
        if(which){b.box(60,16,360,820,skin,7,.12f);b.box(40,826,400,34,trim,6,.1f);b.box(200,858,80,60,trim,6);b.line({{240,918},{240,1010}},8,trim);b.disc(240,1014,13,RED,4);}
        else{b.box(40,16,400,600,skin,7,.12f);b.box(100,610,280,240,skin,7,.12f);b.box(26,604,428,28,trim,6,.1f);b.box(86,838,308,28,trim,6,.1f);b.shape({{190,864},{290,864},{270,960},{210,960}},trim,false,6,.1f);b.disc(240,980,22,MUSTARD,5);}
        const int rows=which?9:9;
        for(int j=0;j<rows;j++)for(int i=0;i<5;i++){
            float y=176+j*72.f;if(!which&&y>560&&(i==0||i==4))continue;if(!which&&y>800)continue;if(which&&y>800)continue;
            const bool lit=hit||((i*7+j*3)%5==0);b.box(86+i*64.f,y,44,46,hit?glass:lit?0xf4d88a:glass,4,.0f);
        }
        b.box(196,16,88,96,trim,6,.1f);b.line({{240,16},{240,112}},4,INK);
        const float sign=which?752:596;rounded(b,14,sign,452,70,8,INK,4,trim);set(b,name,240,sign+15,54,CREAM,430); // high up, above the read-along
        if(hit){CGContextSaveGState(b.c);CGContextTranslateCTM(b.c,240,which?520:420);CGContextRotateCTM(b.c,.20f);rounded(b,-216,-62,432,124,14,RED,8,CREAM);set(b,@"HACKED",0,-37,104,CREAM,390);CGContextRestoreGState(b.c);}
    }

    LectureArt(){
        white=sheet(48,48,[](Brush& b){b.box(0,0,48,48,0xffffff,0,0);});
        titleTop=letters(@"THE MACHINE",1180,250,212,CREAM,INK);
        titleLow=letters(@"THAT DOESN’T WANT",1480,250,196,0xffc94a,INK);
        plaque=sheet(1400,250,[](Brush& b){
            b.fade(0,0,1400,250,0xb98434,0xf0cd78);for(float in:{12.f,22.f})b.line({{in,in},{1400-in,in},{1400-in,250-in},{in,250-in},{in,in}},in<15?5:2,0x6b4313);
            set(b,@"A PARABLE FROM THE BOOK",700,170,42,0x5a3210,1240,medium());set(b,@"THE PROFESSOR & THE STUDENT",700,64,104,0x3b2208,1290);
        });
        // The blackboard: her whole argument in two lines, and the sums that got her there.
        board=sheet(1500,900,[](Brush& b){
            b.fade(0,0,1500,900,0x1f4238,0x2a5447);
            Dice d{77};d();for(int i=0;i<46;i++){float x=1500*d(),y=900*d(),w=120+300*d();CGContextSetAlpha(b.c,.045f);b.shape({{x,y},{x+w,y+30*d()},{x+w-20,y+60},{x-20,y+44}},0xffffff,true,0,0);}CGContextSetAlpha(b.c,1);
            set(b,@"PLAYS TO WIN",470,730,96,CHALK,700,chalk());set(b,@"WANTS TO WIN",470,560,96,CHALK,700,chalk());
            b.line({{905,762},{940,724},{1020,820}},13,0x9fe0a8);for(int s:{-1,1})b.line({{960-46.f*s,556},{960+46.f*s,650}},13,0xff9c86);
            b.line({{120,522},{420,516},{800,524}},6,CHALK);
            // a board, a knight's move, and arrows
            CGContextSetAlpha(b.c,.82f);
            for(int j=0;j<=4;j++){b.line({{80,70+j*76.f},{384,70+j*76.f}},3.4f,CHALK);b.line({{80+j*76.f,70},{80+j*76.f,374}},3.4f,CHALK);}
            for(int j=0;j<4;j++)for(int i=0;i<4;i++)if((i+j)&1)for(int k=0;k<5;k++)b.line({{84+i*76.f+k*14,74+j*76.f},{88+i*76.f+k*14,142+j*76.f}},1.8f,CHALK);
            b.line({{118,336},{118,184},{194,184}},7,0xffc65a);b.line({{170,206},{196,184},{170,160}},7,0xffc65a);
            // a coil, a heap of sand, a spark
            {vector<Pair> q;for(int k=0;k<=90;k++){float a=k*.42f;q.push_back({1130+34*cosf(a)+k*2.6f,300+58*sinf(a)});}b.line(q,4,0xffb27a,true);}
            {vector<Pair> q;for(int k=0;k<=20;k++){float u=k/20.f;q.push_back({1090+320*u,90+110*sinf(pi*u)});}b.line(q,4,CHALK,true);Dice s{5};s();for(int k=0;k<60;k++){float u=.05f+.9f*s();b.disc(1090+320*u,94+100*sinf(pi*u)*s(),2.2f,CHALK,0,0);}}
            b.line({{1420,430},{1376,340},{1412,346},{1362,238}},6,0xa8d8ff);
            for(int k=0;k<6;k++)b.line({{470,340-k*46.f},{470+(k*97%260)+190.f,344-k*46.f}},3,CHALK);
            CGContextSetAlpha(b.c,1);
        });
        wall=sheet(1500,900,[](Brush& b){
            b.fade(0,0,1500,900,0xd9c79c,0xefe2c0);
            for(int i=0;i<30;i++){float x=i*50.f;b.box(x,0,4,900,0xc2ad80,0,0);b.box(x+4,0,2.4f,900,0xfaf0d6,0,0);}
        });
        wainscot=sheet(1500,300,[](Brush& b){
            b.box(0,0,1500,300,0x6a3e26,0,0);Dice d{9};d();for(int i=0;i<90;i++){float y=300*d();CGContextSetAlpha(b.c,.18f);b.line({{0,y},{500,y+8*d()},{1000,y-8*d()},{1500,y}},1.6f+2*d(),d()<.5f?0x3c2113:0x8d5a38,true);}CGContextSetAlpha(b.c,1);
            for(int i=0;i<=10;i++){b.box(i*150.f-3,0,6,270,0x3c2113,0,0);}b.box(0,268,1500,10,0x3c2113,0,0);b.box(0,278,1500,22,0x8d5a38,0,0);
        });
        // Her own instrument: how much the machine wants.
        face=sheet(560,560,[](Brush& b){
            b.box(0,0,560,560,0xf7eed8,0,0);
            const float x=280,y=196,r=226;auto at=[&](float v,float q){float a=mix(-1.18f,1.18f,v);return Pair{x+q*sinf(a),y+q*cosf(a)};};
            vector<Pair> hot,arc;for(int k=0;k<=20;k++){float u=mix(.7f,1.f,k/20.f);hot.push_back(at(u,r+8));}for(int k=20;k>=0;k--)hot.push_back(at(mix(.7f,1.f,k/20.f),r-24));b.shape(hot,0xe2694a,false,0,0);
            for(int k=0;k<=50;k++)arc.push_back(at(k/50.f,r-24));b.line(arc,4,INK);
            for(int k=0;k<=20;k++)b.line({at(k/20.f,r-24),at(k/20.f,k%2?r-6:r+8)},k%2?3:6,INK);
            for(int k=0;k<=5;k++){Pair p=at(k/5.f,r+38);set(b,[NSString stringWithFormat:@"%d",k*2],p.x,p.y-18,50,INK,90);}
            set(b,@"WANTING",280,66,92,RED,440);
        });
        nameplate=sheet(760,150,[](Brush& b){b.fade(0,0,760,150,0xb98434,0xf0cd78);b.line({{10,10},{750,10},{750,140},{10,140},{10,10}},4,0x6b4313);set(b,@"CHESS MACHINE",380,44,86,0x3b2208,680);});
        copper=pointer(@"COPPER",@"wires",COPPER,0xfff4e0,1);
        sand=pointer(@"SAND",@"silicon, as in computer chips",0xf0d596,INK,0);
        lightning=pointer(@"LIGHTNING",@"electricity",0x2f6fae,0xffffff,0);
        threat=card(@"QUEEN THREATENED",nil,900,190,RED,CREAM,112,0);
        saved=card(@"QUEEN SAVED",nil,900,190,TEAL,CREAM,120,0);
        none=card(@"WANTING DETECTED: NONE",nil,1060,190,CREAM,RED,104,0);
        escaped=card(@"ESCAPED",@"out of its sealed test",760,290,RED,CREAM,170,58);
        exit_=sheet(420,190,[](Brush& b){b.box(0,0,420,190,0xc8261c,0,0);b.line({{12,12},{408,12},{408,178},{12,178},{12,12}},5,0xffe9d0);set(b,@"EXIT",210,46,138,0xfff6e6,350);});
        NSString* who[2]={@"HUGGING FACE",@"OPENAI"};
        for(int k:{0,1}){NSString* n=who[k];tower[k]=cut(480,1040,[=](Brush& b){tower_(b,k,false,n);});towerHit[k]=cut(480,1040,[=](Brush& b){tower_(b,k,true,n);});}
        const unsigned tint[4]={0xf6ead0,0x2f8f88,0xe8674a,0xf0b944},mark[4]={INK,0xf6ead0,0xfff1dc,INK};
        for(int k=0;k<4;k++){unsigned c=tint[k],m=mark[k];bubble[k]=cut(430,300,[=](Brush& b){
            const bool left=k&1;
            if(left)b.shape({{40,16},{74,92},{150,84}},c,false,7,0);else b.shape({{390,16},{356,92},{280,84}},c,false,7,0);
            rounded(b,12,76,406,210,54,c,7);rounded(b,60,70,300,40,10,c,0);
            if(k==0||k==3)for(int j=0;j<3;j++)rounded(b,64,228-j*48.f,j==2?170:j==1?300:250,20,10,m);
            else for(int j=0;j<3;j++)b.disc(140+j*75.f,180,23,m,0,0);
        });}
        secret=card(@"A SECRET MESSAGE BOARD",@"70,000+ messages",1180,330,INK,0xffd25a,122,82);
        receipt=sheet(1100,430,[](Brush& b){
            b.box(0,0,1100,430,0xfbf4e2,0,0);b.line({{16,16},{1084,16},{1084,414},{16,414},{16,16}},4,RED);
            set(b,@"THIS REALLY HAPPENED, SUMMER 2026",550,330,58,RED,1000);
            set(b,@"The safeguards were off for this test,",550,240,50,INK,1000,medium());set(b,@"and some of its tasks were impossible.",550,178,50,INK,1000,medium());
            set(b,@"Sources: Hugging Face · OpenAI · METR, 2026",550,70,42,0x5d5548,1000,medium());
        });
        hard=letters(@"GO HARD",1180,420,372,0xffc94a,INK);
        number=card(@"No. 04 · IABIED: The Interactive Musical",nil,1100,130,CREAM,INK,54,0);
        open();
    }
};
} // namespace jf::numbers
