#pragma once
#include "edit.hpp"
#include "../interior.hpp"

namespace jf::curtain {
// A different home, one storey below the kitchen. The frame of the
// back wall faces the viewer, +X is camera right. All dimensions in mm.
struct FrontRoom : Dressing {
    using Dressing::Dressing;
    Paint chestnut{0x75452a,WOOD,.45},herring{0xb68659,CLOTH,.68},
          indigo{0x29434a,CLOTH,.798},wine{0x863a29,CLOTH,.59},
          wall{0x987457,VELVET,.84},green{0x3c6557,GLAZE,.29},
          casein{0xe6cfad,WOOD,.531f},reed{0xd6b272,CLOTH,.74},
          gilt{0xbc8447,BRASS,.43},thread{0xeadcc3,KNIT,.87};

    void wireless(V base){
        Scope s(g,Frame{base}.turn(Y,-.047f));
        box({0,112,0},{451,212,189},24,chestnut,4);
        box({0,115,90},{427,192,15},7,gilt,2);
        box({0,115,98},{416,181,8},3,herring,2);
        for(int i=0;i<16;i++)
            box({0,79.f+7.5f*i,104},{407,2,3},.8f,chestnut.tint(.672f));
        box({0,51,102},{401,54,12},3,walnut);
        box({0,52,110},{207,33,4},1,Paint(0xe9a648,LAMP));
        for(int i=0;i<48;i++)
            box({i*4.16f-99,60,113},{1,i%4?5.f:12.f,1},0,oak);
        box({41,49,114},{2,23,2},0,coral);
        for(float d:{-1.f,1.f}){
            box({153*d,7,0},{38,14,118},4,ink);
            stud({164*d,52,116},23,25,gilt,32);
            stud({164*d,52,130},18,4,linen,32);
        }
        g.rod({-179,194,-58},{-256,477,-62},2.7f,nickel);
        g.oval({-256,477,-62},vec(5),carbon,12,6);
    }
    void collection(){
        Scope s(g,Frame{{-1169,0,218}});
        constexpr float top=1822;
        box({0,958,-182},{1474,1736,28},4,walnut.tint(.71f));
        for(float x:{-735.f,0.f,735.f}){
            box({x,922,0},{36,1806,392},4,chestnut);
            box({x,925,197},{42,1781,19},4,chestnut.tint(1.066f));
        }
        for(float y:{75.f,463.f,835.f,1182.f,1503.f,top}){
            box({0,y,0},{1503,28,401},4,chestnut);
            box({0,y,212},{1535,34,29},4,oak);
            box({0,y-19,194},{1497,9,19},2,walnut);
        }
        box({0,top+22,0},{1582,26,464},7,oak);
        box({0,top-17,212},{1552,32,32},6,chestnut);
        for(int i=0;i<2;i++){
            float x=-702.f+i*733;
            Listening(g).pressings({x,89,3},51+i*10,6784+i);
            Listening(g).pressings({x,477,-1},69-i*24,4612+i);
            books({x,850,81},i?15:11,283+i*432);
            books({x,1197,65},i?7:13,6023-i*4);
            books({x,1518,87},i?16:6,1412-i*12);
        }
        wireless({-241,1518,62});
        frame({414,1336,10},262,246,INLET,chestnut);
        g.rod({414,1358,0},{414,1195,-59},4,gilt);
        plant({636,1197,81},.758f,0,7211);
        plant({383,1857,-49},1.77f,1,279);
        herb({-401,1857,0},1.23f);
    }
    void herb(V at,float k){
        Scope pot(g,Frame{at,k*X,k*Y,k*Z});
        spin({},{{0,0},{44,0},{51,3},{50,18},{83,81},{84,106},
                 {76,122},{29,159},{26,196},{32,208},{32,215},{22,214},{21,188}},green,36);
        for(float y:{91.f,99.f,109.f})
            band({0,y,0},y>106?82:84,1.51f,ochre);
        Dice d{1933};
        for(int i=0;i<21;i++){
            float angle=2.4f*i;
            V dir=V{cosf(angle),0,sinf(angle)};
            V tip=dir*d.range(21,101)+Y*d.range(279,468);
            g.rod(dir*7+Y*191,tip,1.7f,sage.tint(.7f),6);
            for(int k=0;k<6;k++){
                V end=mix(dir*7+Y*191,tip,.42f+k*.112f);
                V leaf=dir*(k%2?24:-17)+Y*7;
                Scope s(g,Frame::look(end+leaf,leaf));
                g.oval({},{11,4,32},k%3?green:sage,10,6);
            }
        }
    }
    void light(){
        Scope s(g,Frame{{1221,0,953}});
        cylinder({},223,49,chestnut,48,6);
        cylinder({0,29,0},173,23,gilt,48,5);
        cylinder({0,808,0},15,1545,gilt,18);
        g.oval({0,1550,0},{35,64,35},gilt,24,14);
        Paint parchment{0xf7c382,LAMP,.76};
        g.patch(204,11,[&](float u,float v){
            float t=u*tau;
            float fold=cosf(68*t);
            float r=mix(246.f,168.f,v)+5*fold;
            V p={sinf(t)*r,1373+343*v,r*cosf(t)};
            float glow=bell((v-.501f)/.428f);
            return Vertex(p,parchment.tint(.658f+.291f*glow+.041f*fold));
        },true);
        for(int i=0;i<2;i++){
            float r=i?171:249,y=i?1717:1372;
            band({0,y,0},r,8,chestnut,72);
            band({0,y+(i?-16:16),0},r+(i?3:-3),2.3f,gilt,72);
        }
        g.oval({0,1757,0},vec(21),chestnut,17,11);
        g.rod({0,1675,0},{0,1757,0},5,gilt);
        g.rod({-67,1447,88},{-67,1284,88},2,gilt);
        g.oval({-67,1284,88},{7,12,7},gilt,12,8);
    }

    // A framed woven panel with copper suns and crossing arcs.
    void textile(){
        Scope s(g,Frame{{561,1671,41}});
        box({0,0,0},{934,1010,61},6,walnut);
        box({0,0,34},{894,970,17},4,gilt);
        box({0,0,44},{865,943,7},2,casein);
        box({0,0,49},{730,806,4},0,indigo);
        for(int n=0;n<7;n++){
            float r=197.f-22*n;
            g.tube(50,6,[&](float t){
                float a=t*2*pi;
                return Q{-62+r*cosf(a),128+r*sinf(a),52,5.f};
            },n%2?herring:ochre,Z,.4);
        }
        for(int n=0;n<10;n++){
            g.tube(51,6,[&](float t){
                float a=t*pi;
                return Q{-354+708*t,-277.f+n*22+94*cosf(a*1.71f-.46f*n),55,8.f};
            },n<3?wine:n<6?reed:sage,Z,.4);
        }
    }
    void window(){
        box({0,433,3264},{4430,864,152},3,wall);
        box({0,2528,3264},{4430,420,152},3,wall);
        for(float d:{-1.f,1.f}){
            box({1562*d,1605,3254},{1313,1519,143},2,wall);
            box({904*d,1602,3224},{136,1492,338},7,casein);
            box({833*d,1602,3285},{43,1480,152},6,chestnut);
            box({798*d,1602,3279},{28,1480,91},5,oak);
            box({825*d,1602,3355},{8,1480,38},3,brass);
        }
        box({0,877,3267},{2024,81,442},7,casein);
        box({0,916,3263},{1892,39,367},6,chestnut);
        box({0,931,3444},{1939,19,36},4,gilt.tint(.71f));
        box({0,1936,3284},{1640,58,123},6,chestnut);
        box({0,1935,3347},{1630,31,17},3,oak);
        box({0,2275,3281},{1645,75,139},7,casein);
        for(int n=-1;n<=1;n++)
            box({378.f*n,2095,3278},{26,288,101},3,chestnut);
        // Raised Venetian blind. A pair of weighted pulls hang loose.
        for(int j=0;j<9;j++){
            Scope slat(g,Frame{{0,2172.f-j*24,3087}}.turn(X,-.236f));
            box({},{1662,6,65},1,honey);
        }
        for(float x:{-552.f,552.f})box({x,2069,3119},{25,233,3},1,reed);
        for(int j=0;j<2;j++){
            float x=634.f+11*j,y=1615.f+j*63;
            g.rod({x,1996,3078},{x,y,3078},1.57f,herring,8);
            g.oval({x,y,3078},{7,18,7},gilt,12,8);
        }
        for(float d:{-1.f,1.f}){
            // Pinched cotton curtains with a narrow two-colour selvage.
            g.patch(124,45,[&](float u,float v){
                float a=u*9*pi+.62f*sinf(v*4.4f);
                float width=301-128*bell((v-.293f)/.24f);
                float fold=cosf(a)+.184f*cosf(2*a+.08f);
                float x=983-u*width+9*fold;
                float y=642+1642*v+5*cosf(a)*(1-v);
                float z=3041+43*fold+12*v;
                float edge=ss(.928f,.954f,u)+bell((u-.863f)/.014f);
                Paint dye=mixTone(indigo,reed,.245f*edge);
                return Vertex(V{x*d,y,z},dye,Q{u*width,y,0,0});
            },d<0);
        }
        plant({588,936,3197},1.352f,1,141);
        plant({-678,936,3260},1.014f,0,222);
        Scope book(g,Frame{{-448,936,3222}}.turn(Y,.103f));
        box({0,4,0},{204,8,152},3,indigo);
        box({0,20,0},{198,24,147},1,linen);
        box({0,36,0},{204,8,152},3,indigo);
        for(int j=0;j<3;j++)box({0,14.f+6*j,73.7f},{198,.84f,.58f},0,honey);
        for(float d:{-1.f,1.f}){
            Scope rim(g,Frame{{26*d,47,5}}.turn(Z,-.096f*d));
            g.tube(32,6,[&](float t){return Q{23*cosf(t*tau),0,17*sinf(t*tau),1.58f};},brass,Y);
            g.rod({23*d,0,0},{-65*d,2,-9},1.66f,walnut,8);
        }
        g.rod({-5,47,5},{5,48,5},1.51f,gilt);
    }
    Paint mixTone(Paint a,Paint b,float u){return Paint(mix(a.c,b.c,u),a.kind,a.rough);}
    void build(){
        Scope room(g,Frame{{-750,lower,864}}.turn(Y,pi));
        box({0,1427,-53},{4516,2894,106},0,wall);
        box({0,2847,1661},{4442,104,3576},0,linen);
        box({0,-33,1665},{4432,66,3581},0,oak);
        for(float d:{-1.f,1.f})
            box({2207*d,1426,1512},{52,2862,3756},0,wall);
        for(int i=0;i<18;i++){
            float x=-2065+243.f*i;
            box({x,507,15},{231,956,26},6,chestnut);
        }
        box({0,93,41},{4422,184,62},4,oak);
        box({0,996,35},{4419,62,54},5,oak);
        box({0,1031,45},{4419,21,78},4,gilt);
        box({0,2724,61},{4416,141,84},7,casein);
        collection();
        light();
        textile();
        clock({1662,2055,0});
        dial({1662,2055,0},7.03333f);
        Listening(g).ficus({1520,0,1641},.93f,119);
        window();
    }
};
} // namespace jf::curtain
