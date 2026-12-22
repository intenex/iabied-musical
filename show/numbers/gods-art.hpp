#pragma once
// No. 02, And Yet: every drawing and every word on the gods' game night. Flat 1970s poster shapes, warm colours, one
// soft-shouldered serif. The words painted here are the whole on-screen copy of the film (the sung lyrics are added later
// by the page).
#include "theatre.hpp"
#include "signs.hpp"

namespace jf::numbers {
struct GodsArt:Signs {
    static constexpr unsigned NIGHT=0x171033,PLUM=0x3c1d5c,MAGENTA=0xc92a63,ORANGE=0xee6a2a,GOLD=0xf0b23a,CREAM=0xfdeccb,BROWN=0x5b2b1d,TEAL=0x1c8f93,INK=0x20131f,
        LEAF=0x3f7d4a,COOL=0x2f9fe8,ICE=0xd9f1ff,STEELY=0x16263f,RED=0xc4271f,WALNUT=0x7a4a2c,TAN=0xe0ae7c;

    // the table
    int square[6],plate[8];
    // cards: what the gods say, and what happened
    int snack,comeback,feet,unbeaten,claws,shell,poison,answer,tools,houses,medicine,gone;
    // ours, and the machine's answer
    int chatbot,sixer,decades,blue;
    // big words
    int and_,yet_,andBlue,yetBlue,fable,versus,champion,checklist;
    // how it works
    int whale_,human,born,learned,bulb_,wave,sun,predict,steer,town,plane,thinks,power,airport;
    // the new player
    int sums[4],bubble,copyKey,pasteKey,easel6,easel5,memory,upgrade;

    static NSString* soft(){static bool once=[]{for(NSString* f in @[@"Fraunces-700.ttf",@"Fraunces-300i.ttf"])CTFontManagerRegisterFontsForURL((__bridge CFURLRef)[NSURL fileURLWithPath:[@"public/fonts/static/" stringByAppendingString:f]],kCTFontManagerScopeProcess,nullptr);return true;}();(void)once;return @"Fraunces-Regular";} // 700

    // ---------------------------------------------------------------- small drawings
    static void stroke(Brush& b,const vector<Pair>& q,float w,unsigned fill,bool smooth=true,float edge=5,unsigned pen=INK){b.line(q,w+2*edge,pen,smooth);b.line(q,w,fill,smooth);}
    static void rays(Brush& b,float x,float y,float r,int n,unsigned a,unsigned c){for(int i=0;i<n;i++){float p=i*tau/n,q=(i+1)*tau/n;b.shape({{x,y},{x+r*sinf(p),y+r*cosf(p)},{x+r*sinf(q),y+r*cosf(q)}},i&1?a:c,false,0,0);}}
    static void apeFace(Brush& b,float x,float y,float s,bool glum=false){
        for(int e:{-1,1}){b.disc(x+e*66*s,y+6*s,25*s,WALNUT,4*s,0);b.disc(x+e*66*s,y+6*s,14*s,TAN,0,0);}
        b.disc(x,y+8*s,66*s,WALNUT,4*s,0);
        b.shape({{x,y+44*s},{x+34*s,y+50*s},{x+46*s,y+16*s},{x+38*s,y-34*s},{x,y-52*s},{x-38*s,y-34*s},{x-46*s,y+16*s},{x-34*s,y+50*s}},TAN,true,0,0);
        for(int e:{-1,1}){b.disc(x+e*20*s,y+18*s,8*s,INK,0,0);b.disc(x+e*20*s+3*s,y+21*s,2.6f*s,CREAM,0,0);b.disc(x+e*6*s,y-6*s,2.6f*s,INK,0,0);}
        float k=glum?-1:1;b.line({{x-20*s,y-(26-4*k)*s},{x,y-(28+5*k)*s},{x+20*s,y-(26-4*k)*s}},4*s,INK,true);
    }
    // A hand held up, with as many fingers as you like.
    static void hand(Brush& b,float x,float y,float s,int n,unsigned skin,bool wrong){
        auto finger=[&](float a,float l,float w,float from,float bend){V d{sinf(a),cosf(a),0},e{sinf(a+bend),cosf(a+bend),0};Pair o{x+from*s,y+40*s};return vector<Pair>{o,{o.x+d.x*l*.5f*s,o.y+d.y*l*.5f*s},{o.x+(d.x*l*.5f+e.x*l*.5f)*s,o.y+(d.y*l*.5f+e.y*l*.5f)*s}};};
        vector<std::pair<vector<Pair>,float>> all;
        for(int i=0;i<n;i++){float u=n>1?i/float(n-1):.5f,q=2*u-1;all.push_back({finger(q*.42f,(wrong?150+38*sinf(i*2.7f+.6f):158-34*q*q),36,q*62,wrong?.34f*sinf(i*4.1f):q*.05f),(wrong?30.f:35.f)*s});}
        all.push_back({vector<Pair>{{x-58*s,y-40*s},{x-104*s,y+4*s},{x-128*s,y+52*s}},37*s});
        for(auto& [q,w]:all)b.line(q,w+11*s,INK,true);
        b.shape({{x-84*s,y+34*s},{x-40*s,y+66*s},{x+44*s,y+66*s},{x+86*s,y+34*s},{x+72*s,y-70*s},{x+44*s,y-150*s},{x-44*s,y-150*s},{x-72*s,y-70*s}},skin,true,5.5f*s,0);
        for(auto& [q,w]:all)b.line(q,w,skin,true);
        b.line({{x-46*s,y-6*s},{x-4*s,y+14*s},{x+50*s,y+2*s}},4*s,BROWN,true);b.line({{x-30*s,y+22*s},{x-34*s,y-30*s},{x-10*s,y-80*s}},4*s,BROWN,true);
    }
    static void microbe(Brush& b,float x,float y,float s,unsigned k,bool face){
        for(int i=0;i<4;i++){float o=(i-1.5f)*22*s;b.line({{x-92*s,y+o*.5f},{x-130*s,y+o+18*s},{x-160*s,y+o-14*s},{x-196*s,y+o*1.3f+12*s}},6*s,INK,true);}
        rounded(b,x-96*s,y-46*s,192*s,92*s,46*s,k,6*s,INK);
        for(int i=0;i<5;i++)b.disc(x+(-60+i*31)*s,y+(i&1?-20:19)*s,6*s,CREAM,0,0);
        if(face){for(int e:{-1,1})b.disc(x+(46+e*15)*s,y+8*s,7*s,INK,0,0);b.line({{x+30*s,y-12*s},{x+46*s,y-20*s},{x+63*s,y-11*s}},5*s,INK,true);}
    }
    static void slash(Brush& b,float x,float y,float r){for(int k:{0,1}){float w=k?r*.17f:r*.17f+10;unsigned c=k?RED:CREAM;b.line({{x-r*.72f,y+r*.72f},{x+r*.72f,y-r*.72f}},w,c);vector<Pair> q;for(int i=0;i<=40;i++){float a=i*tau/40;q.push_back({x+r*cosf(a),y+r*sinf(a)});}b.line(q,w,c,true);}}
    // A playing card: a coloured edge, a cream field, a drawing, words above and below.
    int card(unsigned edge,unsigned ground,unsigned ink,NSString* top,NSString* low,float lowSize,std::function<void(Brush&)> draw){
        return cut(440,620,[=](Brush& b){
            rounded(b,3,3,434,614,42,edge,0);rounded(b,19,19,402,582,30,ground,0);
            CGContextSaveGState(b.c);auto clip=CGPathCreateWithRoundedRect(CGRectMake(19,19,402,582),30,30,nullptr);CGContextAddPath(b.c,clip);CGContextClip(b.c);CGPathRelease(clip);draw(b);CGContextRestoreGState(b.c);
            if(top.length)set(b,top,220,520,62,ink,366,soft());
            if(low.length)set(b,low,220,56,lowSize,ink,370,soft());
            auto line=CGPathCreateWithRoundedRect(CGRectMake(30,30,380,560),22,22,nullptr);b.pen(4,edge);CGContextAddPath(b.c,line);CGContextStrokePath(b.c);CGPathRelease(line);
        });
    }
    int sign(int w,int h,unsigned ground,unsigned edge,std::function<void(Brush&)> draw){
        return cut(w,h,[=](Brush& b){rounded(b,3,3,w-6,h-6,h*.16f,edge,0);rounded(b,15,15,w-30,h-30,h*.13f,ground,0);draw(b);});
    }

    GodsArt(){
        soft();
        white=sheet(48,48,[](Brush& b){b.box(-4,-4,56,56,0xffffff,0,0);});
        // ---------------------------------------------------------------- the squares that matter, on the track
        auto place_=[&](NSString* one,NSString* two,unsigned ground,unsigned ink){return sheet(560,380,[=](Brush& b){b.box(-4,-4,568,388,ground,0,0);if(two){set(b,one,280,206,108,ink,510,soft());set(b,two,280,92,92,ink,500,soft());}else set(b,one,280,132,150,ink,500,soft());});};
        square[0]=place_(@"2,000,000",@"YEARS AGO",PLUM,CREAM);
        square[1]=place_(@"FIRE",nil,ORANGE,CREAM);square[2]=place_(@"FARMS",nil,LEAF,CREAM);square[3]=place_(@"IRON",nil,0x4a4f63,CREAM);square[4]=place_(@"MOON",nil,0xe9e2cf,PLUM);square[5]=place_(@"NOW",nil,MAGENTA,CREAM);
        NSArray* names=@[@"TIGER-GOD",@"SCORPION-GOD",@"WHALE-GOD",@"REDWOOD-GOD",@"BACTERIA-GOD",@"SMALLPOX-GOD",@"APE-GOD",@"A.I."];
        const unsigned tint[8]={ORANGE,0x24202c,0x1f4f8f,0x7a3a24,TEAL,0xb08a2a,GOLD,STEELY};
        for(int i=0;i<8;i++){NSString* n=names[i];unsigned k=tint[i];plate[i]=sign(520,132,k,i==6?BROWN:i==7?COOL:GOLD,[=](Brush& b){set(b,n,260,42,72,i==6?INK:CREAM,452,soft());});}

        // ---------------------------------------------------------------- the taunts
        snack=card(ORANGE,CREAM,INK,@"NO CLAWS",@"SNACK!",104,[](Brush& b){
            rays(b,220,330,420,28,0xf8d9a4,CREAM);
            b.shape({{78,238},{362,238},{372,282},{68,282}},0xd9a05c,true,6,0);b.shape({{60,282},{120,304},{180,280},{240,306},{300,280},{380,300},{376,322},{64,322}},0x7ab04a,true,5,0);
            apeFace(b,220,366,1.12f,true);b.shape({{70,428},{370,428},{378,470},{330,512},{220,526},{110,512},{62,470}},0xe3ad66,true,6,0);
            for(int i=0;i<7;i++)b.disc(120+i*34,470+12*((i*3)%4),5,CREAM,0,0);
        });
        comeback=card(0x24202c,0xe9d23c,INK,@"NO STING",@"NO COMEBACK!",74,[](Brush& b){
            rays(b,220,330,420,24,0xf4e27a,0xe9d23c);b.line({{150,190},{150,480}},15,BROWN);
            b.shape({{152,470},{230,488},{300,452},{366,474},{366,352},{300,330},{230,366},{152,348}},CREAM,true,6,0);apeFace(b,256,408,.60f,true);
        });
        feet=card(0x7a3a24,0xf5b95a,INK,@"",@"300 FEET!",92,[](Brush& b){
            b.fade(19,140,402,470,0xf7c56a,0xee8a3a);b.box(0,130,440,40,0x5d7a3a,0,0);
            b.shape({{196,150},{206,600},{250,600},{262,150},{290,134},{168,134}},0x8a4028,false,6,0);for(int i=0;i<5;i++)b.line({{212+i*9.f,160},{216+i*6.f,600}},3,0x5e2818);
            for(int i=0;i<6;i++)for(int s:{-1,1}){float y=300+i*52,l=132-i*13;b.shape({{228,y},{228+s*l*.5f,y+26},{228+s*l,y+4},{228+s*l*.6f,y-20}},i&1?0x3f7d4a:0x2f6a40,true,5,0);}
            apeFace(b,92,186,.36f);b.line({{372,150},{372,580}},5,INK);for(int i=0;i<=8;i++)b.line({{352,150+i*53.f},{372,150+i*53.f}},5,INK);
        });
        unbeaten=card(TEAL,CREAM,INK,@"BRAINS: 0",@"BEATEN: 0",82,[](Brush& b){
            rays(b,220,330,420,28,0xbfe3dc,CREAM);b.shape({{120,300},{320,300},{300,196},{140,196}},GOLD,false,6,0);b.box(130,164,180,34,BROWN,6,0);
            for(int s:{-1,1})b.line({{220+s*96.f,286},{220+s*142.f,270},{220+s*120.f,226},{220+s*84.f,222}},14,GOLD,true);microbe(b,238,372,1.0f,0x37b3a8,true);
        });
        // no claws, no shell, no poison
        claws=card(MAGENTA,CREAM,INK,@"",@"NO CLAWS",84,[](Brush& b){
            b.disc(220,300,88,0xe58a3a,7,0);for(int i=0;i<4;i++){float a=(i-1.5f)*.46f,x=220+126*sinf(a),y=318+126*cosf(a);b.shape({{x-19,y+10},{x+19,y+10},{x+40*sinf(a)+4,y+112}},0x3a3040,false,6,0);b.disc(x,y,38,0xe58a3a,7,0);}b.disc(220,286,46,0x7a3a24,0,0);slash(b,220,350,166);
        });
        shell=card(MAGENTA,CREAM,INK,@"",@"NO SHELL",84,[](Brush& b){
            b.shape({{84,300},{110,420},{220,488},{330,420},{356,300}},0x4a9a6a,true,7,0);b.shape({{70,300},{370,300},{358,268},{82,268}},0xd8c07a,true,7,0);
            for(int i=-1;i<=1;i++)b.line({{220+i*70.f,300},{220+i*54.f,400},{220+i*12.f,482}},7,0x2c6a48,true);b.line({{104,376},{220,396},{336,376}},7,0x2c6a48,true);slash(b,220,360,166);
        });
        poison=card(MAGENTA,CREAM,INK,@"",@"NO POISON",84,[](Brush& b){
            b.shape({{190,474},{250,474},{250,420},{306,356},{306,232},{286,214},{154,214},{134,232},{134,356},{190,420}},0x8a5ac0,true,7,0);b.box(182,470,76,34,BROWN,6,0);
            b.disc(220,316,46,CREAM,0,0);b.box(194,258,52,34,CREAM,0,0);for(int e:{-1,1})b.disc(220+e*18,318,12,INK,0,0);for(int e:{-1,0,1})b.line({{220+e*13.f,258},{220+e*13.f,280}},5,INK);slash(b,220,360,166);
        });
        answer=card(BROWN,GOLD,INK,@"",@"",10,[](Brush& b){rays(b,220,310,520,26,0xf7cf6a,GOLD);star(b,220,310,196,120,14,RED,0,7);set(b,@"AND",220,322,96,CREAM,260,soft());set(b,@"YET!",220,232,104,CREAM,270,soft());});
        tools=card(BROWN,GOLD,INK,@"",@"TOOLS",104,[](Brush& b){rays(b,220,350,520,26,0xf7cf6a,GOLD);
            b.on(220,350,1,.6f,[&]{b.box(-15,-170,30,300,0x8a5230,6,0);b.shape({{-80,120},{60,120},{84,146},{60,182},{-80,182}},0x8d97a8,false,6,0);});
            b.on(220,350,1,-.6f,[&]{b.box(-15,-170,30,280,0x8d97a8,6,0);b.shape({{-52,166},{-22,166},{-22,132},{22,132},{22,166},{52,166},{52,112},{24,84},{-24,84},{-52,112}},0x8d97a8,false,6,0);});});
        houses=card(BROWN,GOLD,INK,@"",@"HOUSES",96,[](Brush& b){rays(b,220,350,520,26,0xf7cf6a,GOLD);
            b.box(118,206,204,170,CREAM,7,0);b.shape({{86,366},{354,366},{220,500}},RED,false,7,0);b.box(192,206,58,100,BROWN,6,0);b.box(136,290,42,46,0x7fc4d8,6,0);b.box(264,290,42,46,0x7fc4d8,6,0);b.box(282,430,32,70,BROWN,6,0);});
        medicine=card(BROWN,GOLD,INK,@"",@"MEDICINE",84,[](Brush& b){rays(b,220,350,520,26,0xf7cf6a,GOLD);
            b.on(220,350,1,-.7f,[&]{b.box(-34,-90,68,190,0xe8f6fa,7,0);b.box(-30,-86,60,100,0x4ab0c8,0,0);b.box(-48,98,96,20,0x8d97a8,6,0);b.box(-10,116,20,56,0x8d97a8,6,0);b.box(-34,168,68,18,0x8d97a8,6,0);b.box(-14,-112,28,24,0x8d97a8,6,0);b.line({{0,-112},{0,-190}},7,INK);for(int i=0;i<4;i++)b.line({{8,-60+i*36.f},{30,-60+i*36.f}},5,INK);});});
        gone=cut(980,360,[](Brush& b){b.on(490,180,1,.0f,[&]{for(int k:{0,1})rounded(b,-470+k*20,-160+k*20,940-k*40,320-k*40,34-k*8,k?CREAM:RED,0);set(b,@"SMALLPOX",0,46,92,RED,820,soft());set(b,@"ERADICATED 1980",0,-92,118,RED,850,soft());});});

        // ---------------------------------------------------------------- our own taunts, and the answer in another hand
        chatbot=card(0x8a8f9c,CREAM,INK,@"JUST A",@"CHATBOT",92,[](Brush& b){rounded(b,84,252,272,184,46,0x7fc4d8,7,INK);b.shape({{130,262},{186,262},{112,190}},0x7fc4d8,false,7,0);b.box(130,256,58,16,0x7fc4d8,0,0);for(int i=0;i<3;i++)b.disc(152+i*68,346,19,INK,0,0);});
        sixer=card(0x8a8f9c,CREAM,INK,@"",@"CAN’T DRAW HANDS",62,[](Brush& b){hand(b,226,300,1.28f,6,0xf0b48c,true);});
        decades=card(0x8a8f9c,CREAM,INK,@"",@"",10,[](Brush& b){set(b,@"DECADES AWAY",220,488,64,INK,360,soft());set(b,@"IT’S A BUBBLE",220,294,64,INK,360,soft());set(b,@"IT’S A BET",220,96,72,INK,360,soft());
            for(int i=0;i<3;i++)b.disc(140+i*80,416,30-6*(i==1),0x9ad4e4,5,0);b.line({{60,372},{380,372}},4,0x8a8f9c);b.line({{60,264},{380,264}},4,0x8a8f9c);for(int i=0;i<4;i++)b.disc(118+i*68,206,26,i&1?RED:GOLD,6,0);});
        blue=card(COOL,STEELY,ICE,@"",@"",10,[](Brush& b){rays(b,220,310,520,26,0x1d3557,STEELY);set(b,@"AND",220,334,140,ICE,340,soft());set(b,@"YET",220,206,150,ICE,340,soft());});

        // ---------------------------------------------------------------- big words
        and_=letters(@"AND",980,460,400,GOLD,BROWN,soft());yet_=letters(@"YET!",1180,460,400,GOLD,BROWN,soft());andBlue=letters(@"AND",980,460,400,0xa6ecff,0x0d3a86,soft());yetBlue=letters(@"YET!",1180,460,400,0xa6ecff,0x0d3a86,soft());
        fable=sign(1100,420,PLUM,GOLD,[](Brush& b){set(b,@"A FABLE",550,196,190,GOLD,980,soft());set(b,@"Nothing like this ever happened.",550,88,66,CREAM,960,@"Fraunces-Italic");});
        versus=sign(1400,300,NIGHT,GOLD,[](Brush& b){set(b,@"WHO WINS THE EARTH?",700,96,140,GOLD,1260,soft());});
        champion=sign(820,460,BROWN,GOLD,[](Brush& b){set(b,@"UNBEATEN",410,290,120,GOLD,720,soft());set(b,@"FOR 3 BILLION YEARS",410,176,74,CREAM,720,soft());microbe(b,440,92,.62f,0x37b3a8,true);});
        checklist=sign(620,700,CREAM,BROWN,[](Brush& b){apeFace(b,310,574,.92f,true);NSArray* w=@[@"ARMOR",@"FANGS",@"STINGS"];for(int i=0;i<3;i++){float y=366-i*142;set(b,w[i],384,y,104,INK,340,soft());b.line({{72,y-2},{152,y+78}},19,RED);b.line({{72,y+78},{152,y-2}},19,RED);}});

        // ---------------------------------------------------------------- how it works
        whale_=sign(420,150,0x1f4f8f,CREAM,[](Brush& b){set(b,@"WHALE",210,46,92,CREAM,350,soft());});human=sign(420,150,RED,CREAM,[](Brush& b){set(b,@"HUMAN",210,46,92,CREAM,350,soft());});
        born=sign(760,250,LEAF,CREAM,[](Brush& b){set(b,@"BORN KNOWING HOW",380,92,92,CREAM,660,soft());});
        learned=sign(760,250,ORANGE,CREAM,[](Brush& b){set(b,@"FIGURED IT OUT",380,92,96,CREAM,660,soft());});
        bulb_=cut(200,270,[](Brush& b){b.disc(100,164,78,0xffd65a,7,0);b.box(70,34,60,58,0x9aa0ac,7,0);for(int i=0;i<3;i++)b.line({{72,48+i*16.f},{128,48+i*16.f}},5,INK);b.line({{78,150},{90,180},{100,150},{110,180},{122,150}},6,ORANGE,true);});
        wave=cut(1500,230,[](Brush& b){vector<Pair> q={{4,4}};for(int i=0;i<=80;i++){float u=i/80.f;q.push_back({4+u*1492,178+30*sinf(u*tau*6)});}q.push_back({1496,4});b.shape(q,0x2a86b0,true,0,0);
            for(int k=0;k<3;k++){vector<Pair> l;for(int i=0;i<=80;i++){float u=i/80.f;l.push_back({4+u*1492,(150-k*44)+26*sinf(u*tau*6+k*.5f)});}b.line(l,11,k==0?0xe6f5f2:k==1?0x6fc0d4:0x4aa0c0,true);}});
        sun=cut(700,700,[](Brush& b){for(int k=0;k<4;k++)star(b,350,350,340-k*56,250-k*44,20,k==0?ORANGE:k==1?0xf58f32:k==2?GOLD:0xffd65a,k*.08f);b.disc(350,350,120,0xffeaa0,0,0);});
        auto move=[&](NSString* n,NSString* word,NSString* what,unsigned k){return sign(640,820,k,CREAM,[=](Brush& b){b.disc(320,626,104,CREAM,0,0);set(b,n,320,574,150,k,170,soft());set(b,word,320,326,176,CREAM,560,soft());set(b,what,320,190,62,CREAM,540,soft());});};
        predict=move(@"1",@"PREDICT",@"see it coming",TEAL);steer=move(@"2",@"STEER",@"make it happen",MAGENTA);
        // the town: streets to follow with a finger
        town=sheet(1200,860,[](Brush& b){b.box(-4,-4,1208,868,0xf3dcae,0,0);
            for(int i=0;i<7;i++)for(int j=0;j<5;j++){unsigned k[]={0xe9c27e,0xdfb06a,0x9dbb72,0xe7a56a,0xeac98e};rounded(b,30+i*168,30+j*168,136,136,14,k[(i*3+j*2)%5]);}
            for(int i=0;i<9;i++){float x=60+((i*5)%7)*168,y=60+((i*3)%5)*168;b.box(x,y,42,52,i&1?0xb5533a:0x7a5a8a,0,0);b.shape({{x-6,y+52},{x+48,y+52},{x+21,y+80}},BROWN,false,0,0);}
            rounded(b,858,692,320,150,18,0xcfe3ea,6,INK);set(b,@"AIRPORT",1018,740,72,INK,280,heavy());});
        plane=cut(560,260,[](Brush& b){b.shape({{40,120},{120,96},{430,96},{520,128},{470,164},{120,164}},CREAM,true,7,0);b.shape({{60,150},{30,238},{84,238},{142,160}},ORANGE,false,7,0);b.shape({{210,118},{300,118},{200,16},{150,16}},0xd9dde4,false,7,0);b.line({{140,124},{500,124}},12,ORANGE);for(int i=0;i<7;i++)b.disc(190+i*38,144,8,0x3a5a78,0,0);});
        thinks=cut(420,430,[](Brush& b){for(int k:{0,1}){float g=k?0:9;unsigned c=k?CREAM:INK;for(auto [x,y,r]:{std::tuple{130.f,290.f,96.f},{230.f,330.f,92.f},{310.f,270.f,92.f},{270.f,190.f,96.f},{150.f,190.f,92.f},{60.f,72.f,30.f},{28.f,24.f,15.f}})b.disc(x,y,r+g,c,0,0);}rounded(b,172,150,92,220,22,0x2a2c38,0);b.disc(218,330,28,0x5a2a2a,0,0);b.disc(218,260,31,0xffd23a,0,0);b.disc(218,190,28,0x24503a,0,0);for(int i=0;i<8;i++){float a=i*tau/8+.39f;b.line({{218+66*cosf(a),260+66*sinf(a)},{218+92*cosf(a),260+92*sinf(a)}},9,0xf0a52a);}});
        airport=sign(520,190,0x24606e,CREAM,[](Brush& b){set(b,@"AIRPORT",210,64,92,CREAM,330,heavy());b.line({{396,94},{470,94}},16,CREAM);b.shape({{456,60},{456,128},{496,94}},CREAM,false,0,0);});
        power=sign(1500,560,MAGENTA,GOLD,[](Brush& b){set(b,@"THE SPECIAL POWER",750,372,150,GOLD,1360,soft());set(b,@"PREDICT + STEER",750,218,140,CREAM,1300,soft());set(b,@"across more of the world than any other animal",750,96,66,CREAM,1340,@"Fraunces-Italic");});

        // ---------------------------------------------------------------- the new player
        auto sum=[&](NSString* left,NSString* right,unsigned k,float big){return sign(1420,240,STEELY,0x3a5a86,[=](Brush& b){NSString* f=soft();NSString* l=left;(void)f;set(b,l,350,88,74,ICE,570,soft());set(b,right,1010,big>100?72:80,big,k,700,soft());});};
        sums[0]=sum(@"CHIP, PER SECOND",@"1,000,000,000",0x7fd0ff,112);sums[1]=sum(@"BRAIN CELL",@"100",0xffc56a,112);sums[2]=sum(@"BE GENEROUS",@"÷ 1,000",ICE,100);sums[3]=sum(@"STILL",@"10,000× FASTER",0x7fd0ff,104);
        bubble=cut(760,470,[](Brush& b){b.shape({{250,150},{360,150},{170,16}},CREAM,false,7,0);rounded(b,24,120,712,326,70,CREAM,7,INK);b.box(262,118,92,20,CREAM,0,0);set(b,@"“ONE…”",380,276,130,INK,600,soft());set(b,@"one word an hour",380,184,68,0x6a6470,600,@"Fraunces-Italic");});
        copyKey=sign(420,190,0xe6ebf2,0x9aa8ba,[](Brush& b){set(b,@"COPY",210,58,104,STEELY,340,heavy());});pasteKey=sign(420,190,COOL,0x9aa8ba,[](Brush& b){set(b,@"PASTE",210,58,104,0xffffff,340,heavy());});
        auto canvas_=[&](bool wrong){return sheet(700,860,[=](Brush& b){b.fade(-4,-4,708,868,wrong?0xb9a7c9:0x7fb8d0,wrong?0xe7c7b0:0xf6dfb4);hand(b,360,380,2.0f,wrong?6:4,wrong?0xe8a58a:0xeab08a,wrong);});};
        easel6=canvas_(true);easel5=canvas_(false);
        memory=sign(900,240,STEELY,COOL,[](Brush& b){set(b,@"MEMORY: 1,000 BRAINS",450,84,96,ICE,800,soft());});
        upgrade=sign(900,240,STEELY,COOL,[](Brush& b){set(b,@"UPGRADES ITS OWN MIND",450,86,88,ICE,800,soft());});
        open();
    }
};
} // namespace jf::numbers
