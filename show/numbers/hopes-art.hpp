#pragma once
// No. 07's scenery, painted. Every word the stage shows is in here (search for @").
#include "flats.hpp"

namespace jf::numbers {
struct HopesArt:Studio {
    static constexpr unsigned RED=0xb23a2e,TEAL=0x2f7f80,GOLD=0xdda63a,CREAM=0xf4e7c9,NAVY=0x27375a,SAGE=0x7f9b68,ROSE=0xdf9c86,BRICK=0xa8583c,SMOKE=0xcfc4b4,STONE=0xb9ab96,TIN=0x8fa3a8,DARK=0x3a2f35;
    int title,plant,cog,horse,carriage,wheel,car,tyre,glue,pasture,robot,arm,
        rule,island,mainland,hand,machine,basket,wolf,dog,better,couch,paws,star,
        earth,sign,pie,start,chair,palace,plinth,plank,ant,letter,lens,no,smart,good,needle,law,house,factory,wave,puff,gauge,board,digits[10],moon,sky,town,
        chart,parlour,night,dusk,fineprint,watts,heart,jupiter,saturn,mars,plaque,plea,agrees;
    HopesArt(){
        title=cut(1120,330,[](Brush& b){
            b.shape({{40,60},{190,60},{150,150},{190,235},{40,235},{90,150}},0x8e2b24,false,6);
            b.shape({{1080,60},{930,60},{970,150},{930,235},{1080,235},{1030,150}},0x8e2b24,false,6);
            b.shape({{130,95},{330,70},{560,60},{790,70},{990,95},{990,275},{790,252},{560,242},{330,252},{130,275}},RED,true,7,.12f);
            b.line({{150,118},{340,92},{560,82},{780,92},{970,118}},4,GOLD,true);b.line({{150,255},{340,232},{560,222},{780,232},{970,255}},4,GOLD,true);
            b.text(@"HOPES & COPES",560,112,96,CREAM,@"Superclarendon-Black",770,1);
        });
        plant=cut(640,660,[](Brush& b){
            for(auto [x,h]:{std::pair{120.f,560.f},std::pair{250.f,500.f}}){
                b.shape({{x-44,200},{x+44,200},{x+30,h},{x-30,h}},BRICK,false,6);b.box(x-40,h-6,80,26,0x7c3f2d,5);
                for(float y=250;y<h-40;y+=44)b.line({{x-34,y},{x+34,y}},2.5f,0x7c3f2d);
            }
            b.shape({{20,16},{620,16},{620,300},{530,370},{440,300},{440,372},{350,300},{350,340},{20,340}},BRICK,false,7);
            for(int j=0;j<12;j++)for(int i=0;i<10;i++)b.line({{36.f+i*54+(j&1)*26,32.f+j*23},{66.f+i*54+(j&1)*26,32.f+j*23}},2.4f,0x86452f);
            b.disc(175,150,100,0x51362f,7);b.disc(175,150,84,0xefdcb2,4,.05f);
            b.box(360,16,120,170,0x4b3a3a,6);b.line({{420,16},{420,186}},4);
            for(int i=0;i<2;i++){b.box(510,60+i*110,80,76,0xf2c967,6,.05f);b.line({{550,60.f+i*110},{550,136.f+i*110}},4);b.line({{510,98.f+i*110},{590,98.f+i*110}},4);}
            for(float x:{350.f,560.f})b.box(x,300,12,140,0x51362f,4,0);b.box(306,424,300,96,CREAM,7,.05f);b.text(@"POWER",456,444,68,0x2a1c1a,@"Superclarendon-Black",268,1);
        });
        cog=cut(200,200,[](Brush& b){
            for(int i=0;i<10;i++){float a=i*tau/10;b.on(100,100,1,a,[&]{b.box(70,-13,24,26,GOLD,4,.1f);});}
            b.disc(100,100,76,GOLD,5);for(int i=0;i<5;i++){float a=i*tau/5;b.disc(100+42*cosf(a),100+42*sinf(a),17,0x51362f,4,0);}b.disc(100,100,15,DARK,4,0);
        });
        horse=cut(560,520,[](Brush& b){
            unsigned coat=0x9a6138,mane=0x3b2620;
            for(auto [x,d]:{std::pair{150.f,-18.f},std::pair{385.f,20.f}})b.shape({{x-22,225},{x+26,225},{x+20+d,120},{x+24+d,34},{x-10+d,34},{x-14+d,120}},0x7a4a2c,true,6);
            b.shape({{88,300},{60,250},{70,150},{40,118},{66,108},{92,170},{104,262}},mane,true,6);
            b.shape({{92,226},{94,318},{170,342},{270,328},{350,352},{400,420},{430,478},{452,500},{462,474},{502,440},{530,392},{520,366},{492,362},{462,386},{436,372},{430,300},{420,236},{340,206},{190,204}},coat,true,7);
            for(auto [x,d]:{std::pair{118.f,14.f},std::pair{420.f,-16.f}})b.shape({{x-24,246},{x+30,240},{x+20+d,124},{x+26+d,22},{x-14+d,22},{x-16+d,124}},coat,true,6);
            for(float x:{118.f,407.f})b.box(x,12,46,24,DARK,5,0);
            b.shape({{352,362},{330,408},{366,440},{386,482},{430,496},{452,502},{436,452},{410,396},{386,350}},mane,true,5);
            b.disc(472,440,7,0x1a1212,0,0);b.line({{505,385},{520,392}},4);b.line({{500,372},{482,372}},4);
            b.line({{448,470},{470,412},{506,408}},9,RED);b.line({{470,412},{452,388}},9,RED);
            b.shape({{360,220},{398,232},{428,320},{420,378},{388,362},{384,300}},RED,true,6);
            b.line({{100,268},{390,272}},8,RED);
        });
        carriage=cut(620,470,[](Brush& b){
            b.line({{40,100},{120,86},{470,86},{600,150}},12,DARK,true);
            b.shape({{120,120},{470,120},{500,190},{486,260},{120,260},{96,190}},0x7b2532,true,7);
            b.shape({{150,258},{440,258},{432,420},{400,446},{190,446},{158,420}},0x7b2532,false,7);
            b.box(184,290,96,116,0xf0d79e,6,.05f);b.box(312,290,96,116,0xf0d79e,6,.05f);
            b.line({{104,196},{492,196}},6,GOLD);b.line({{156,272},{436,272}},6,GOLD);b.line({{180,434},{410,434}},7,GOLD);
            b.shape({{500,240},{590,250},{596,280},{560,300},{500,290}},DARK,true,5);
            b.disc(460,330,20,GOLD,5);
        });
        wheel=cut(230,230,[](Brush& b){b.wheel(115,115,106,0xb23a2e,0x8a2c26,12);});
        car=cut(720,420,[](Brush& b){
            b.shape({{30,90},{690,90},{700,150},{668,206},{470,214},{440,240},{150,244},{70,214},{36,160}},TEAL,true,7);
            b.shape({{150,236},{170,330},{250,342},{262,238}},0x5a2e2a,true,6);b.shape({{300,236},{318,312},{388,320},{398,236}},0x5a2e2a,true,6);
            b.line({{440,236},{478,352}},9,GOLD);b.box(452,250,10,100,0xbcd6d8,4,0);
            b.line({{110,240},{120,392},{470,392}},9,DARK);b.shape({{90,378},{500,378},{478,410},{118,410}},DARK,true,6);
            b.line({{60,150},{660,150}},6,GOLD);
            b.disc(690,190,25,GOLD,6);b.disc(690,190,14,0xfff0b8,3,0);
            b.line({{420,246},{400,286}},8);b.disc(396,292,26,0x5a2e2a,6,0);b.disc(396,292,17,TEAL,4,0);
            b.shape({{520,212},{640,206},{650,160},{520,160}},0x24696b,true,5);
            for(int i=0;i<5;i++)b.line({{540.f+i*22,206},{540.f+i*22,166}},4);
        });
        tyre=cut(210,210,[](Brush& b){b.disc(105,105,98,0x2c2628,6,.1f);b.wheel(105,105,74,GOLD,0xb5852c,10);});
        glue=cut(270,330,[](Brush& b){
            b.shape({{30,24},{240,24},{252,90},{232,226},{38,226},{18,90}},0x4c6b80,true,7);
            b.disc(135,226,98,0x36505f,6,.05f,.2f);b.disc(135,229,80,0xefe0b4,4,0,.18f);
            b.box(44,74,182,92,CREAM,6,.05f);b.text(@"GLUE",135,96,58,0x2a1c1a,@"Superclarendon-Black",160,1);
            b.line({{160,232},{206,316}},15,0x9a6b3c);b.shape({{128,196},{182,214},{166,262},{136,256}},0x5b3a26,true,5);
        });
        pasture=cut(760,300,[](Brush& b){
            b.shape({{10,10},{750,10},{750,120},{610,176},{430,140},{250,196},{90,150},{10,100}},SAGE,true,7,.1f);
            for(int i=0;i<34;i++){float x=30+i*21.3f,y=24+37*fabsf(sinf(i*2.7f));b.line({{x-6,y},{x-9,y+16}},3,0x5d7a4c);b.line({{x,y},{x+1,y+20}},3,0x5d7a4c);b.line({{x+6,y},{x+10,y+15}},3,0x5d7a4c);}
            b.box(352,130,16,60,0x7a5230,5);b.box(250,180,230,76,CREAM,6,.05f);b.text(@"PASTURE",365,199,44,0x2a1c1a,@"Superclarendon-Black",200,1);
        });
        robot=cut(360,680,[](Brush& b){
            for(float x:{104.f,196.f}){b.box(x,40,56,170,TIN,6);b.box(x-14,14,84,40,DARK,6,.05f);for(int j=0;j<4;j++)b.line({{x,70.f+j*34},{x+56,70.f+j*34}},4);}
            b.box(60,200,240,260,TIN,7);b.box(92,300,176,120,CREAM,6,.05f);
            for(int i=0;i<3;i++){b.disc(124+i*56,360,20,i==1?RED:GOLD,5,.05f);}
            for(int i=0;i<4;i++)for(float y:{216.f,444.f})b.disc(78+i*68,y,6,DARK,0,0);
            b.line({{100,250},{260,250}},5);b.line({{100,272},{260,272}},5);
            b.box(150,458,60,34,DARK,5,.05f);b.box(88,486,184,136,TIN,7);
            for(float x:{136.f,224.f}){b.disc(x,560,27,0xfff0b8,6,0);b.disc(x,560,10,DARK,0,0);}
            b.box(126,504,108,22,DARK,4,0);for(int i=0;i<5;i++)b.line({{142.f+i*18,504},{142.f+i*18,526}},3,TIN);
            b.line({{180,622},{180,650}},7);b.disc(180,658,13,RED,5,0);
        });
        arm=cut(110,330,[](Brush& b){
            for(int j=0;j<6;j++)b.box(33+(j&1)*3,90+j*36,40,40,j&1?0x7d9196:TIN,5,.1f);
            b.disc(55,306,20,DARK,5,0);b.shape({{34,96},{14,60},{22,18},{42,14},{38,52},{55,66},{72,52},{68,14},{88,18},{96,60},{76,96}},DARK,true,5,.05f);
        });
        rule=cut(720,820,[](Brush& b){
            b.shape({{40,40},{680,40},{690,780},{30,780}},CREAM,false,8,.06f);b.box(66,66,588,688,CREAM,4,0);
            b.text(@"THE RULE OF TRADE",360,676,54,0x2a1c1a,@"Superclarendon-Black",540,1);b.line({{110,655},{610,655}},5,RED);
            // Two traders swap a loaf for a fish: both come out ahead.
            for(float s:{0.f,1.f}){
                float x=200+s*320;unsigned col=s?NAVY:RED;
                b.shape({{x-58,360},{x+58,360},{x+38,500},{x-38,500}},col,true,6);b.disc(x,548,42,0xeec39a,6,.08f);
                b.box(x-46,582,92,12,DARK,4,0);b.box(x-28,590,56,34,DARK,4,0);
            }
            b.shape({{268,420},{330,440},{340,464},{300,474},{262,452}},0xc98a45,true,5);
            b.shape({{384,452},{420,432},{456,448},{474,430},{474,472},{456,458},{420,474}},0x7da6ae,true,5);
            b.line({{300,508},{360,534},{420,508}},6,RED,true);b.line({{408,524},{422,507},{402,503}},6,RED);
            b.text(@"BOTH SIDES GAIN*",360,268,52,RED,@"Superclarendon-Black",520,1);
            b.line({{110,228},{610,228}},4);
            b.text(@"* if both sides are still there",360,160,38,0x2a1c1a,@"Superclarendon-BoldItalic",540,1);
            b.text(@"afterwards",360,112,38,0x2a1c1a,@"Superclarendon-BoldItalic",540,1);
        });
        island=cut(480,430,[](Brush& b){
            b.shape({{30,60},{90,20},{220,34},{330,16},{440,60},{456,140},{390,196},{280,176},{170,206},{60,166}},SAGE,true,7,.12f);
            for(auto [x,y]:{std::pair{110.f,120.f},std::pair{330.f,110.f}}){b.box(x,y,70,54,CREAM,5,.1f);b.shape({{x-10,y+54},{x+80,y+54},{x+35,y+96}},RED,false,5);b.box(x+26,y,18,30,DARK,3,0);}
            for(int i=0;i<5;i++){float x=210+i*22;b.line({{x,66},{x,104}},4,0x4f6d3f);b.disc(x,110,11,GOLD,3,0);}
            b.line({{232,150},{232,400}},8,0x7a5230);b.shape({{236,320},{370,330},{336,358},{370,392},{236,398}},GOLD,true,6,.08f);b.text(@"US",290,340,40,0x2a1c1a,@"Superclarendon-Black",60,1);
        });
        mainland=cut(620,560,[](Brush& b){
            b.shape({{20,20},{600,20},{604,190},{520,240},{400,214},{280,250},{130,214},{24,170}},0x5d6f78,true,7,.12f);
            for(int i=0;i<4;i++){float x=80+i*130,h=250+50*((i*7)%3);b.shape({{x,180},{x+76,180},{x+70,h+80},{x+6,h+80}},TIN,false,6);for(int j=0;j<5;j++)b.box(x+18,200+j*(h-140)/5,40,18,0xfff0b8,3,0);b.line({{x+38,h+80},{x+38,h+130}},6);b.disc(x+38,h+136,10,RED,4,0);}
        });
        hand=cut(820,330,[](Brush& b){
            for(int j=0;j<7;j++)b.box(380+j*62,110,66,110,j&1?0x7d9196:TIN,6,.12f);
            b.box(270,80,124,170,DARK,7,.05f);
            b.shape({{280,226},{180,262},{90,256},{40,220},{52,196},{100,214},{180,212},{280,176}},TIN,true,7);
            b.shape({{280,190},{170,196},{70,182},{16,140},{30,118},{84,144},{180,152},{280,140}},TIN,true,7);
            b.shape({{280,146},{190,140},{110,112},{70,66},{88,50},{130,84},{200,104},{280,100}},TIN,true,7);
            for(P p:{P{180,236},P{172,174},P{196,122}})b.disc(p.x,p.y,9,DARK,0,0);
        });
        machine=cut(760,760,[](Brush& b){
            b.shape({{30,20},{730,20},{730,560},{620,690},{140,690},{30,560}},NAVY,false,8);
            b.shape({{60,48},{700,48},{700,540},{600,656},{160,656},{60,540}},0x33476f,false,5,.05f);
            for(int j=0;j<5;j++)for(int i=0;i<7;i++)b.disc(122+i*86,118+j*84,27,0x1c2742,5,0);
            b.box(210,556,340,74,CREAM,6,.05f);b.text(@"BETTER USES",380,573,46,0x2a1c1a,@"Superclarendon-Black",310,1);
            b.shape({{340,690},{420,690},{400,744},{360,744}},GOLD,false,6);
        });
        basket=cut(1000,300,[](Brush& b){
            b.shape({{60,30},{940,30},{984,210},{16,210}},0xb98246,false,8);
            for(int j=0;j<5;j++)for(int i=0;i<24;i++){float x=44+i*39.f+(j&1)*19,y=44+j*34;if(x<930)b.shape({{x,y},{x+34,y},{x+34,y+26},{x,y+26}},(i+j)&1?0xc99150:0xa56f38,true,3,0);}
            b.shape({{10,206},{990,206},{996,262},{500,274},{4,262}},RED,true,7);
            for(int i=0;i<17;i++)b.disc(48+i*56.f,232,9,CREAM,0,0);
        });
        wolf=cut(560,520,[](Brush& b){
            unsigned fur=0x6b6670;
            b.shape({{30,120},{10,220},{60,262},{110,238},{96,180}},fur,true,6);
            for(auto [x,d]:{std::pair{120.f,-6.f},std::pair{330.f,8.f}})b.shape({{x,200},{x+56,200},{x+44+d,90},{x+52+d,20},{x+2+d,20},{x+8+d,90}},0x55505a,true,6);
            b.shape({{70,190},{84,276},{170,300},{270,288},{330,340},{352,430},{366,500},{398,446},{430,452},{448,502},{470,430},{484,392},{544,344},{536,316},{470,304},{430,270},{420,200},{300,172},{150,166}},fur,true,7);
            for(auto [x,d]:{std::pair{90.f,8.f},std::pair{376.f,-8.f}})b.shape({{x,220},{x+58,216},{x+46+d,96},{x+56+d,14},{x+2+d,14},{x+8+d,96}},fur,true,6);
            b.shape({{470,336},{540,330},{516,306},{474,300}},CREAM,true,4,0);
            for(int i=0;i<5;i++)b.shape({{478.f+i*12,316},{484.f+i*12,302},{490.f+i*12,316}},0xffffff,false,2,0);
            b.disc(446,392,11,GOLD,4,0);b.line({{426,416},{460,404}},7);b.disc(540,336,10,0x1a1212,0,0);
            for(int i=0;i<7;i++)b.line({{310.f+i*16,300.f+i*4},{302.f+i*16,268.f+i*4}},4);
        });
        dog=cut(500,460,[](Brush& b){
            unsigned fur=0xd09a52;
            b.line({{70,230},{30,290},{54,350}},22,0x2a1c1a,true);b.line({{70,230},{30,290},{54,350}},13,fur,true);
            for(float x:{110.f,290.f})b.shape({{x,190},{x+50,190},{x+46,20},{x+4,20}},0xb27e3e,true,6);
            b.shape({{60,180},{70,262},{160,282},{260,270},{310,300},{320,380},{370,424},{430,404},{486,350},{484,320},{430,300},{392,250},{380,190},{260,166},{140,162}},fur,true,7);
            for(float x:{76.f,330.f})b.shape({{x,206},{x+54,202},{x+50,14},{x+2,14}},fur,true,6);
            b.shape({{330,396},{300,350},{306,288},{340,270},{362,320},{368,400}},0x8a5a2c,true,6);
            b.disc(412,366,9,0x1a1212,0,0);b.disc(480,340,13,0x1a1212,0,0);b.line({{440,316},{466,322},{478,330}},5,0x2a1c1a,true);
            b.shape({{446,314},{470,316},{474,280},{454,272}},0xe2747a,true,4,0);
            b.line({{330,268},{388,244}},13,RED);b.disc(368,238,14,GOLD,4,0);
        });
        better=cut(520,500,[](Brush& b){
            unsigned fur=0xf3ead8;
            b.line({{74,230},{40,300},{84,360},{120,330}},24,0x2a1c1a,true);b.line({{74,230},{40,300},{84,360},{120,330}},15,fur,true);
            for(float x:{110.f,290.f})b.shape({{x,190},{x+54,190},{x+50,20},{x+4,20}},0xd9ccb4,true,6);
            b.shape({{60,180},{70,266},{160,288},{260,276},{310,306},{320,390},{372,436},{436,416},{492,360},{490,326},{434,304},{392,254},{380,190},{260,166},{140,162}},fur,true,7,.08f);
            for(float x:{76.f,330.f}){b.shape({{x,206},{x+58,202},{x+54,14},{x+2,14}},fur,true,6,.08f);b.disc(x+28,196,11,GOLD,4,0);b.disc(x+28,104,9,GOLD,4,0);}
            b.shape({{332,404},{296,360},{300,290},{338,270},{364,326},{372,410}},ROSE,true,6);
            b.disc(414,376,14,TEAL,5,0);b.disc(417,380,5,0xffffff,0,0);b.disc(486,350,13,0x1a1212,0,0);b.line({{436,322},{462,322},{484,336}},5,0x2a1c1a,true);
            b.box(150,206,96,46,GOLD,5,.05f);b.text(@"NEW",198,215,32,0x2a1c1a,@"Superclarendon-Black",80,1);
            b.shape({{300,268},{250,300},{256,236}},RED,true,5);b.shape({{310,264},{362,286},{352,226}},RED,true,5);b.disc(306,262,13,RED,5,0);
            for(P p:{P{470,466},P{280,440},P{34,430}})b.shape({{p.x,p.y+24},{p.x+6,p.y+6},{p.x+24,p.y},{p.x+6,p.y-6},{p.x,p.y-24},{p.x-6,p.y-6},{p.x-24,p.y},{p.x-6,p.y+6}},GOLD,false,4,0);
        });
        couch=cut(920,440,[](Brush& b){
            for(float x:{100.f,780.f})b.box(x,14,40,50,0x5b3a26,5);
            b.shape({{110,120},{120,370},{300,410},{460,392},{620,410},{800,370},{810,120}},0x3f7d73,true,8);
            b.shape({{100,56},{820,56},{820,190},{100,190}},0x4a8f83,true,7);b.line({{460,64},{460,186}},6);
            b.shape({{30,56},{120,56},{130,240},{84,276},{26,246}},0x3f7d73,true,7);b.shape({{890,56},{800,56},{790,240},{836,276},{894,246}},0x3f7d73,true,7);
            for(int i=0;i<5;i++)b.disc(220+i*120,300,9,GOLD,3,0);
        });
        paws=cut(420,150,[](Brush& b){
            for(int i=0;i<4;i++)b.on(60+i*98,46+(i&1)*42,1,-.3f+.1f*i,[&]{b.disc(0,0,25,0x4b2f1d,0,0,.8f);for(int k=-1;k<3;k++)b.disc(-15+k*13+6,30-3*(k==-1||k==2),9,0x4b2f1d,0,0);});
        });
        star=cut(1180,1180,[](Brush& b){
            vector<Pair> ray;for(int i=0;i<48;i++){float a=i*tau/48,r=i&1?380:(i%4?500:570);ray.push_back({590+r*cosf(a),590+r*sinf(a)});}
            b.shape(ray,GOLD,false,9,.05f);b.disc(590,590,360,0xf0c65a,8,.05f);b.disc(590,590,330,0xf7dc8a,5,.03f);
            for(int k=0;k<7;k++)b.line([&]{vector<Pair> q;for(int i=0;i<=80;i++){float a=i*tau/80,r=300-k*40;r*=1+.06f*sinf(a*(5+k)+k);q.push_back({590+r*cosf(a),590+r*sinf(a)});}return q;}(),4.5f,0x8a5a1e,true);
            b.disc(590,590,34,0x8a5a1e,0,0);
        });
        earth=sheet(760,380,[](Brush& b){
            b.fade(-4,-4,770,390,0x2c6f8f,0x3f8fae);
            auto land=[&](vector<Pair> q){b.shape(q,0x7fa35a,true,4,.06f);};
            land({{120,330},{200,340},{240,300},{210,250},{170,230},{150,190},{120,220},{90,270}});land({{180,180},{230,170},{240,120},{205,50},{185,90},{172,140}});
            land({{350,320},{420,340},{430,290},{380,270},{345,290}});land({{350,250},{430,245},{450,190},{410,90},{380,100},{370,170},{340,210}});
            land({{440,330},{560,350},{680,320},{660,260},{590,230},{560,180},{530,230},{470,240},{450,290}});land({{600,130},{670,140},{690,95},{630,75},{590,95}});
            b.box(-4,356,770,40,0xf4f4ee,0,0);b.box(-4,-10,770,34,0xf4f4ee,0,0);
        });
        sign=cut(820,300,[](Brush& b){
            b.box(20,24,780,250,CREAM,8,.05f);b.box(38,42,744,214,CREAM,4,0);
            b.text(@"EARTH: 0.2%",410,140,96,RED,@"Superclarendon-Black",680,1);
            b.text(@"of everything orbiting the Sun",410,72,42,0x2a1c1a,@"Superclarendon-BoldItalic",680,1);
        });
        // Everything that goes round the Sun, by weight: Jupiter, Saturn, two more giants, and one thread of Earth.
        pie=cut(460,520,[](Brush& b){
            const P o{230,214};const float r=196;
            auto slice=[&](float from,float to,unsigned c){vector<Pair> q{{o.x,o.y}};for(int i=0;i<=40;i++){float a=pi*.5f-tau*mix(from,to,i/40.f);q.push_back({o.x+r*cosf(a),o.y+r*sinf(a)});}b.shape(q,c,false,6,.05f);};
            slice(.003f,.715f,0xe0ab74);slice(.715f,.928f,GOLD);slice(.928f,.997f,0x9cc7bf);
            b.text(@"JUPITER",272,140,46,0x2a1c1a,@"Superclarendon-Black",230,1);
            b.on(118,244,1,.30f,[&]{b.text(@"SATURN",0,-10,34,0x2a1c1a,@"Superclarendon-Black",130,1);});
            b.line({{o.x,o.y},{o.x,o.y+r+34}},9,0x1f5c5e);
            b.shape({{o.x-4,452},{o.x+168,452},{o.x+146,480},{o.x+168,508},{o.x-4,508}},TEAL,false,5,.04f);b.text(@"EARTH",o.x+72,465,36,CREAM,@"Superclarendon-Black",130,1);
        });
        start=cut(520,300,[](Brush& b){
            b.shape({{20,150},{20,280},{500,280},{500,150},{310,150},{310,110},{370,110},{260,14},{150,110},{210,110},{210,150}},RED,false,8,.06f);
            b.text(@"STARTS HERE",260,190,62,CREAM,@"Superclarendon-Black",430,1);
        });
        chair=cut(560,860,[](Brush& b){
            b.box(150,14,50,90,0x5b3a26,6);b.box(360,14,50,90,0x5b3a26,6);
            b.shape({{210,620},{350,620},{360,720},{200,720}},0x3a2a26,true,6);
            b.shape({{160,700},{400,700},{410,724},{150,724}},0x1f1a1e,true,6,.05f);b.shape({{200,722},{362,722},{372,846},{190,846}},0x1f1a1e,false,7,.05f);b.line({{198,742},{364,742}},14,RED);
            b.shape({{110,90},{450,90},{470,420},{440,620},{360,672},{200,672},{120,620},{90,420}},0x7b2532,true,9);
            for(int j=0;j<4;j++)for(int i=0;i<3;i++)b.disc(180+i*100,190+j*120,11,GOLD,4,0);
            b.shape({{40,110},{116,110},{120,330},{76,360},{36,326}},0x7b2532,true,7);b.shape({{520,110},{444,110},{440,330},{484,360},{524,326}},0x7b2532,true,7);
        });
        plinth=cut(700,210,[](Brush& b){
            b.box(34,14,632,150,STONE,7,.05f);b.box(12,150,676,48,CREAM,7,.05f);
            b.box(110,40,480,86,CREAM,5,.04f);b.text(@"PALACE FOR ANTS",350,60,50,0x2a1c1a,@"Superclarendon-Black",440,1);
        });
        plank=cut(700,60,[](Brush& b){b.box(10,12,680,34,0xb9834e,6,.07f);for(float x=70;x<660;x+=62)b.line({{x,16},{x,42}},4,0x7a5230);});
        palace=cut(420,400,[](Brush& b){
            b.box(30,16,360,150,CREAM,6);b.box(150,16,120,240,CREAM,6);
            for(float x:{30.f,330.f}){b.box(x,150,60,96,CREAM,6);b.shape({{x-10,246},{x+70,246},{x+30,320}},TEAL,false,6);}
            b.shape({{136,256},{284,256},{260,320},{210,344},{160,320}},TEAL,true,6);b.line({{210,344},{210,390}},5);b.shape({{212,362},{250,374},{212,388}},RED,false,4,0);
            b.shape({{184,16},{236,16},{236,86},{210,108},{184,86}},DARK,true,5,0);
            for(int i=0;i<4;i++)b.box(50+i*92-(i>1?20:0),80,34,50,GOLD,4,0);
        });
        ant=cut(150,90,[](Brush& b){
            for(int s=0;s<3;s++){float x=50+s*18;b.line({{x,44},{x-9+s*7,22},{x-13+s*10,6}},4,DARK);}
            b.disc(32,46,25,DARK,3,0,.75f);b.disc(68,48,15,DARK,3,0,.85f);b.disc(98,56,18,DARK,3,0);b.disc(105,61,4,CREAM,0,0);b.line({{108,72},{128,84}},4,DARK);b.line({{102,74},{112,86}},4,DARK);
        });
        letter=cut(330,220,[](Brush& b){
            b.box(12,12,306,196,CREAM,6,.05f);b.line({{14,206},{165,96},{316,206}},6);b.line({{14,14},{120,120}},4);b.line({{316,14},{210,120}},4);b.disc(165,102,30,RED,5,.06f);
            b.text(@"?",165,86,40,CREAM,@"Superclarendon-Black",0,1);
        });
        lens=cut(240,480,[](Brush& b){b.box(104,14,32,210,0x7a4a2c,6);b.box(98,204,44,26,GOLD,5);b.disc(120,350,112,GOLD,7,.08f);b.disc(120,350,88,0xcfe3e4,5,.03f);b.line({{76,372},{92,404},{122,416}},8,0xffffff,true);});
        no=cut(560,330,[](Brush& b){
            b.on(0,0,1,0,[&]{b.shape({{22,22},{538,22},{538,308},{22,308}},CREAM,false,0,0);
            b.pen(16,RED);CGContextStrokeRect(b.c,CGRectMake(38,38,484,254));b.pen(5,RED);CGContextStrokeRect(b.c,CGRectMake(60,60,440,210));
            b.text(@"NO.",280,86,196,RED,@"Superclarendon-Black",400,1);});
        });
        auto dial=[](NSString* word,unsigned face){return [word,face](Brush& b){
            b.box(150,14,120,90,DARK,6);b.shape({{40,90},{380,90},{380,300},{330,420},{210,476},{90,420},{40,300}},face,true,8);
            vector<Pair> arc;for(int i=0;i<=24;i++){float a=pi*(1-i/24.f);arc.push_back({210+130*cosf(a),240+130*sinf(a)});}
            arc.push_back({340,226});arc.push_back({80,226});b.shape(arc,CREAM,false,6,.03f);
            for(int i=0;i<=8;i++){float a=pi*(1-i/8.f);b.line({{210+104*cosf(a),240+104*sinf(a)},{210+122*cosf(a),240+122*sinf(a)}},5);}
            b.text(word,210,134,68,CREAM,@"Superclarendon-Black",290,1);};};
        smart=cut(420,490,dial(@"SMART",TEAL));good=cut(420,490,dial(@"GOOD",RED));
        needle=cut(40,150,[](Brush& b){b.shape({{8,14},{32,14},{22,140},{18,140}},0x1a1212,false,3,0);b.disc(20,18,14,GOLD,4,0);});
        law=cut(340,420,[](Brush& b){
            b.shape({{24,24},{292,24},{292,396},{24,396}},0x6e2a2c,false,8);b.shape({{292,24},{318,44},{318,404},{292,396}},CREAM,false,5);b.line({{52,30},{52,390}},8,GOLD);
            b.text(@"LAW",174,250,86,GOLD,@"Superclarendon-Black",200,1);b.line({{84,230},{264,230}},6,GOLD);
            b.line({{174,90},{174,196}},7,GOLD);b.line({{110,182},{238,182}},7,GOLD);for(float x:{110.f,238.f}){b.line({{x,182},{x-24,136}},3,GOLD);b.line({{x,182},{x+24,136}},3,GOLD);b.shape({{x-30,136},{x+30,136},{x,112}},GOLD,true,3,0);}b.box(140,74,68,18,GOLD,3,0);
        });
        house=cut(300,330,[](Brush& b){
            b.box(196,220,38,86,BRICK,5);b.box(44,14,212,170,CREAM,6);b.shape({{18,184},{282,184},{150,300}},RED,false,7);b.box(126,14,50,88,TEAL,5,.05f);for(float x:{64.f,198.f}){b.box(x,98,42,44,0xf2c967,5,0);b.line({{x+21,98},{x+21,142}},3);b.line({{x,120},{x+42,120}},3);}
        });
        factory=cut(420,560,[](Brush& b){
            unsigned wall=0x4a434d;
            for(float x:{110.f,215.f,320.f}){b.shape({{x-26,190},{x+26,190},{x+18,500},{x-18,500}},0x5c525c,false,6);b.box(x-24,494,48,20,0x352e36,5,0);}
            b.shape({{14,14},{406,14},{406,210},{310,276},{310,210},{212,276},{212,210},{114,276},{114,210},{14,276}},wall,false,7,.1f);
            for(int j=0;j<2;j++)for(int i=0;i<5;i++)b.box(40+i*74,44+j*76,44,46,0xf0913c,5,0);
        });
        wave=cut(1480,260,[](Brush& b){
            vector<Pair> q={{10,10}};q.push_back({1470,10});q.push_back({1470,120});
            for(int i=11;i>=0;i--){float x=24+i*122;q.push_back({x+100,128});q.push_back({x+74,206});q.push_back({x+30,222});q.push_back({x+18,190});q.push_back({x+46,182});q.push_back({x+30,146});}
            q.push_back({10,120});b.shape(q,0x2f6f86,true,7,.05f);
            for(int i=0;i<12;i++){float x=34+i*122;b.line({{x,60},{x+30,78},{x+66,58},{x+96,76}},5,0x8fc1c6,true);b.line({{x+18,100},{x+48,116},{x+80,98}},5,0x8fc1c6,true);}
        });
        puff=cut(300,240,[](Brush& b){b.shape({{40,60},{100,26},{190,30},{256,64},{276,120},{236,164},{196,172},{160,214},{106,200},{84,160},{36,142},{22,96}},0xe9e0d2,true,6,.10f);b.line({{90,96},{128,120},{170,104}},4,0x9c8f84,true);b.line({{170,140},{206,136}},4,0x9c8f84,true);});
        gauge=cut(210,900,[](Brush& b){
            b.shape({{46,140},{164,140},{164,850},{105,888},{46,850}},CREAM,true,8,.04f);b.disc(105,96,82,RED,8,.08f);b.box(84,130,42,690,0xe8dcc6,5,0);b.box(84,130,42,120,RED,5,0);
            for(int i=0;i<12;i++)b.line({{132,270.f+i*46},{i%3?146.f:154.f,270.f+i*46}},5);
        });
        board=cut(860,520,[](Brush& b){
            b.box(24,24,812,460,0x35513f,9,.06f);b.box(24,24,812,460,0x35513f,0,0);b.pen(16,0xa56f38);CGContextStrokeRect(b.c,CGRectMake(28,28,804,452));
            b.text(@"HOPES & COPES",70,342,72,CREAM,@"Superclarendon-Black",500);b.text(@"GRANTED",70,130,72,CREAM,@"Superclarendon-Black",400);b.line({{66,256},{794,256}},5,CREAM);
        });
        for(int i=0;i<10;i++)digits[i]=cut(130,180,[i](Brush& b){b.box(8,8,114,164,CREAM,6,.05f);b.text([NSString stringWithFormat:@"%d",i],65,42,128,i?0x2a1c1a:RED,@"Superclarendon-Black",96,1);});
        moon=cut(260,260,[](Brush& b){vector<Pair> q;for(int i=0;i<=22;i++){float a=-1.3f+i*(2*pi-1.9f+.0f)/22+1.0f;q.push_back({130+112*cosf(a),130+112*sinf(a)});}for(int i=16;i>=0;i--){float a=-.95f+i*1.9f/16;q.push_back({196-108*cosf(a)*.62f+20,130+88*sinf(a)});}b.shape(q,0xf6e3a8,false,7,.05f);});
        sky=sheet(1500,1040,[](Brush& b){
            b.fade(-4,-4,1510,1050,0xf6c58a,0x3f8ea6);
            for(int i=0;i<44;i++){float a=pi*i/44;b.trace({{750,260},{750+1700*cosf(a),260+1700*sinf(a)},{750+1700*cosf(a+pi/88),260+1700*sinf(a+pi/88)}},false,true);b.tone(0xfff0c4,.34f);CGContextFillPath(b.c);}
            b.disc(750,260,190,0xf6cf6c,7,.04f);
            for(P p:{P{210,760},P{1210,820},P{1040,600},P{380,560}})b.on(p.x-150,p.y-60,1,0,[&]{b.shape({{40,60},{100,36},{190,38},{256,60},{276,110},{236,150},{196,150},{160,190},{106,180},{84,146},{36,132},{22,96}},0xfdf4e0,true,3.5f,.06f);});
            b.shape({{-20,-20},{1520,-20},{1520,210},{1300,270},{1090,210},{870,262},{640,206},{420,280},{190,216},{-20,264}},0x6f9a78,true,7,.08f);
            b.shape({{-20,-20},{1520,-20},{1520,120},{1230,176},{980,110},{700,160},{450,100},{200,166},{-20,118}},0x4f7f63,true,7,.08f);
        });
        town=cut(1480,400,[](Brush& b){
            unsigned walls[]={0xe5cfa6,0xc98a68,0xdab588,0xb9a58e,0xd29a78};float x=14;
            for(int i=0;i<13;i++){float w=92+((i*37)%40),h=130+((i*53)%120);b.box(x,14,w,h,walls[i%5],6);
                if(i%3)b.shape({{x-8,14+h},{x+w+8,14+h},{x+w/2,14+h+70}},i&1?RED:0x5c6f7e,false,6);else b.box(x-6,14+h,w+12,18,DARK,5,0);
                for(int j=0;j<int(h/62);j++)for(int k=0;k<2;k++)b.box(x+16+k*(w-58),34+j*56,26,32,0xf6d582,4,0);x+=w+4;if(x>1360)break;}
        });
        // Verse two's sea chart.
        chart=sheet(1240,860,[](Brush& b){
            b.fade(-4,-4,1250,870,0x9cc7bf,0x6fa9ad);
            for(int j=0;j<17;j++){vector<Pair> q;for(int i=0;i<=40;i++)q.push_back({i*31.f,30.f+j*52+9*sinf(i*1.05f+j*1.7f)});b.line(q,3,j&1?0x5f9aa1:0xb9d9cf,true);}
            for(int i=0;i<22;i+=1)b.line({{330.f+i*27,470+70*sinf(i*.145f)},{345.f+i*27,470+70*sinf((i+.55f)*.145f)}},7,RED);
            b.on(620,705,1,0,[&]{b.disc(0,0,82,CREAM,5,.05f);for(int i=0;i<8;i++){float a=i*tau/8,r=i&1?52:104;b.shape({{0,0},{13*cosf(a+1.57f)+20*cosf(a),13*sinf(a+1.57f)+20*sinf(a)},{r*cosf(a),r*sinf(a)}},i&1?GOLD:RED,false,3,0);b.shape({{0,0},{-13*cosf(a+1.57f)+20*cosf(a),-13*sinf(a+1.57f)+20*sinf(a)},{r*cosf(a),r*sinf(a)}},i&1?CREAM:DARK,false,3,0);}});
            b.pen(16,0xa56f38);CGContextStrokeRect(b.c,CGRectMake(8,8,1224,844));b.pen(4,DARK);CGContextStrokeRect(b.c,CGRectMake(22,22,1196,816));
        });
        // Verse three's parlour.
        parlour=sheet(1240,860,[](Brush& b){
            for(int i=0;i<21;i++){b.trace({{i*62.f,-4},{i*62.f+62,-4},{i*62.f+62,870},{i*62.f,870}},false,true);b.tone(i&1?0xd98f7d:0xe8b39c);CGContextFillPath(b.c);
                for(int j=0;j<9;j++)if(i&1){float x=i*62.f+31,y=210+j*84.f;b.disc(x,y,9,0xf4d9a8,0,0);for(int k=0;k<5;k++)b.disc(x+15*cosf(k*tau/5+1.57f),y+15*sinf(k*tau/5+1.57f),8,0xb75f55,0,0);}}
            b.box(-10,-6,1260,150,0x7a4a34,7,.06f);for(int i=0;i<9;i++)b.box(18+i*138.f,24,110,92,0x8f5a40,5,.05f);b.box(-10,140,1260,22,GOLD,5,.05f);
            b.box(500,430,240,300,GOLD,8,.08f);b.box(528,458,184,244,0x3f6a63,5,.05f);
            b.disc(620,548,52,CREAM,4,.05f);for(int k=0;k<4;k++)b.disc(560+k*40.f,620+(k%3?22.f:0.f),20,CREAM,4,0);
            for(float x:{170.f,900.f}){b.box(x,300,180,360,0x9ccbd0,8,0);b.line({{x+90,300},{x+90,660}},7);b.line({{x,480},{x+180,480}},7);b.shape({{x-40,690},{x+220,690},{x+196,560},{x+210,300},{x+150,320},{x+176,600},{x+4,600},{x+30,320},{x-30,300},{x-16,560}},RED,true,6,.1f);}
        });
        // Verse four's sky at night.
        night=sheet(1240,860,[](Brush& b){
            b.fade(-4,-4,1250,870,0x3d4b86,0x10173a);Dice d{31};d();
            for(int i=0;i<210;i++){float x=d()*1240,y=d()*860,r=1.5f+2.6f*d();b.disc(x,y,r,i%5?0xf7efd2:0xf3c56b,0,0);}
            for(int i=0;i<16;i++){float x=60+d()*1120,y=140+d()*680,r=11+10*d();b.shape({{x,y+r},{x+r*.24f,y+r*.24f},{x+r,y},{x+r*.24f,y-r*.24f},{x,y-r},{x-r*.24f,y-r*.24f},{x-r,y},{x-r*.24f,y+r*.24f}},0xf8e3a0,false,0,0);}
        });
        // The interlude: the last of the light.
        dusk=sheet(1240,860,[](Brush& b){b.fade(-4,-4,1250,870,0xc2502a,0x0d0f22);for(int j=0;j<9;j++){vector<Pair> q;for(int i=0;i<=20;i++)q.push_back({i*62.f,110.f+j*50+16*sinf(i*.6f+j*2.1f)});b.line(q,9-j*.6f,j<4?0xd9743a:0x5a2f3c,true);}});
        // What the magnifying glass finds in the small print; it lies over the glass, the right way up.
        fineprint=cut(330,330,[](Brush& b){b.disc(165,165,150,0xfbf3df,6,.02f);
            b.text(@"still",165,172,86,RED,@"Superclarendon-BoldItalic",250,1);b.text(@"there",165,88,86,RED,@"Superclarendon-BoldItalic",250,1);});
        watts=cut(230,120,[](Brush& b){b.box(12,12,206,96,CREAM,6,.04f);b.text(@"100 W",115,38,54,0x2a1c1a,@"Superclarendon-Black",180,1);});
        heart=cut(560,520,[](Brush& b){b.shape({{280,30},{120,170},{40,310},{70,430},{170,480},{250,440},{280,390},{310,440},{390,480},{490,430},{520,310},{440,170}},RED,true,9,.10f);b.shape({{110,330},{120,400},{180,430},{150,380}},0xf3b2a4,true,0,0);});
        jupiter=cut(420,420,[](Brush& b){b.disc(210,210,196,0xd9a878,8,.10f);for(auto [y,h,c]:{std::tuple{120.f,34.f,0xb87950u},std::tuple{190.f,26.f,0xefd9b0u},std::tuple{250.f,40.f,0xb87950u},std::tuple{320.f,22.f,0xefd9b0u}}){float a=root(sq(192)-sq(y-210)),e=root(sq(192)-sq(y+h-210));b.shape({{210-a+6,y},{210+a-6,y},{210+e-6,y+h},{210-e+6,y+h}},c,false,0,.05f);}b.shape({{250,150},{300,158},{310,176},{270,186},{240,172}},RED,true,4,0);});
        saturn=cut(560,360,[](Brush& b){b.shape({{14,130},{120,120},{300,150},{470,212},{546,262},{430,262},{250,226},{90,176}},GOLD,true,7,.05f);b.disc(280,186,122,0xe8c98a,8,.10f);b.line({{176,150},{384,216}},9,0xc79a58);b.line({{166,190},{362,262}},7,0xc79a58);b.shape({{40,140},{180,150},{380,206},{524,254},{400,238},{200,178}},0xf0d79e,true,5,.03f);});
        mars=cut(220,220,[](Brush& b){b.disc(110,110,98,0xc8573a,7,.10f);b.disc(80,130,20,0xa5432c,4,0);b.disc(140,84,14,0xa5432c,4,0);b.disc(126,150,10,0xa5432c,3,0);});
        plaque=cut(640,230,[](Brush& b){b.box(14,14,612,202,GOLD,8,.06f);b.box(30,30,580,170,0xf0d79e,4,0);b.text(@"HIS FORTUNE",320,132,48,0x2a1c1a,@"Superclarendon-Bold",520,1);b.text(@"$50 BILLION",320,54,72,0x7b2532,@"Superclarendon-Black",540,1);});
        plea=cut(640,330,[](Brush& b){b.box(14,14,612,302,CREAM,8,.05f);b.text(@"For the ants, please:",320,232,50,0x2a1c1a,@"Superclarendon-BoldItalic",540,1);b.text(@"$100 MILLION",320,134,78,RED,@"Superclarendon-Black",570,1);b.text(@"(only 0.2% of it!)",320,56,50,0x2a1c1a,@"Superclarendon-BoldItalic",540,1);});
        agrees=no;
        open();
    }
};
} // namespace jf::numbers
