#pragma once
#include "craft.hpp"

namespace jf {
// Small fixed fittings of the rented kitchen. Keep the worktop and
// stove heights, the faucet, door pivots and the kettle's landing spot
// in Interior, where the actors' contact positions are measured.
struct Fittings : Craft {
    using Craft::Craft;
    Paint sagewood{0x597e72,GLAZE,.49f},trim{0xc3a473,BRASS,.37f},
          chalk{0xe2dac8,GLAZE,.48f},grout{0xc8beb2,WALL,.75f},
          tin{0x9ba6ad,STEEL,.33f},celadon{0x8bb39f,GLAZE,.275f},
          oldGold{0xb38752,BRASS,.41f},slip{0xede1c7,GLAZE,.29f};
    // A shallow camber, rounded arris and variations in the depth of
    // the glaze. The tile edges turn into a bed of slightly recessed
    // grout. Each patch has an independent normal field and light chart.
    void tiles(V p,int w,int h,float pitch){
        box(p-Z*5,{w*pitch,h*pitch,18},0,grout);
        Dice d{713};
        for(int i=0;i<w;i++)for(int j=0;j<h;j++){
            V o=p+V{(i-(w-1)*.5f)*pitch,(j-(h-1)*.5f)*pitch,0};
            float tiltX=d.sym()*.303f,tiltY=d.sym()*.268f;
            float bow=d.range(.21f,1.07f),lift=d.range(6.32f,7.18f);
            float phase=d.sym();
            auto ceramic=Paint(mix(rgb(0xe5d9ca),rgb(0xe4e0d7),d()),
                               TILE,d.range(.222f,.306f)).tint(d.range(.941f,1.051f));
            auto coord=[&](float u){
                float s=fabsf(u-.5f)*2;
                float half=pitch*.5f-1.16f;
                float steps[5]={0,half*.694f,half-4.2f,half-1.05f,half};
                return copysignf(steps[int(roundf(4*s))],u-.5f);
            };
            g.patch(8,8,[&](float u,float v){
                float x=coord(u),y=coord(v);
                float a=x*2/pitch,b=y*2/pitch;
                float r=std::max(fabsf(a),fabsf(b));
                float edge=ss(.88f,.996f,r);
                float height=lift+(1-a*a)*(1-b*b)*bow+a*tiltX+b*tiltY;
                height+=.19f*sinf(3.7f*a+phase*4)*cosf(3*b+phase*5);
                float side=ss(.965f,.983f,r);
                height=mix(height-.72f*edge,3.f,side);
                float corner=ss(.862f,.989f,fabsf(a*b));
                V pos=o+V{x-corner*a*1.52f,y-corner*b*1.52f,height};
                return Vertex(pos,ceramic.tint(1-.071f*edge),Q{x,y,phase,edge});
            });
        }
    }
    void tins(){
        // Shallow open shelf above the sink. A brass light channel
        // sits just back from the beaded hardwood edge.
        V p={578,1600,-2090};
        box(p,{706,42,328},7,honey,2);
        box(p+V{0,10,156},{701,28,21},4,oak);
        box(p+V{0,-21,132},{659,13,47},3,oldGold);
        box({583,1572,-1954},{601,11,28},4,Paint(0xffba77,LAMP,4.62f),2);
        for(float side:{-1.f,1.f}){
            float x=578+side*279;
            box({x,1516,-2257},{36,146,29},5,walnut);
            box({x,1572,-2106},{30,18,272},4,walnut);
            g.curve({Q{x,1467,-2244,7},Q{x,1494,-2224,7},Q{x,1548,-2163,7},
                     Q{x,1568,-2048,7}},trim,15,7,X,.593f);
            for(float h:{1455.f,1528.f})stud({x,h,-2243},4,3,trim);
        }
        for(int i=0;i<3;i++){
            V q={333.f+133*i,1621,-2072+8*sinf(i*9.f)};
            float h=122+32.f*i;
            Paint glaze=i==2?Paint(0x668e85,GLAZE,.273f):slip;
            spin(q,{{0,0},{47,0},{54,5},{57,15},{57,h-7},{55,h-1},
                    {49,h},{44,h+4},{0,h+4}},glaze,29);
            band(q+Y*(h-8),56,1.8f,honey);
            band(q+Y*14,57,1.27f,trim);
            cylinder(q+Y*(h+2),58,21,oak,28,6);
            cylinder(q+Y*(h+21),18,11,walnut,18,3);
            band(q+Y*(h+8),58,1.4f,brass);
            for(float y:{.44f,.51f})box(q+V{1,h*y,57},{21+(y-.33f)*71,4,1.6f},.7f,oldGold);
        }
        // A small fluted bowl nested inside an older stoneware bowl.
        for(int i=0;i<2;i++){
            V q={784.f-7*i,1621.f+i*34,-2075};
            spin(q,{{0,0},{46,0},{51,3},{52,9},{66,15},{83,28},
                    {91,45},{92,58},{88,60},{83,58},{79,41},{68,31},
                    {48,19},{0,15}},i?celadon:crock,33);
            band(q+Y*54,91,2.33f,linen);
        }
    }
    void extractor(){
        // Enamel extractor with a recessed aluminium mesh, a rocker
        // switch, twin brushed reflectors and ivory ceramic lenses.
        box({1270,1642,-2085},{667,90,430},16,chalk,3);
        box({1270,1594,-2053},{598,14,307},5,iron);
        box({1270,1584,-2113},{546,11,152},4,Paint(0x303537,STEEL,.41f));
        for(int i=-8;i<=8;i++){
            float x=1270+30.f*i;
            box({x,1579,-2113},{2.32f,3,137},1,tin);
        }
        for(int i=0;i<9;i++)box({1270,1578,-2181+17.f*i},{539,2,2},.7f,tin);
        for(float x:{1070.f,1470.f}){
            cylinder({x,1581,-1924},63,15,iron,34,5);
            band({x,1581,-1924},53,6,tin,38,7);
            g.oval({x,1583,-1924},{51,7,51},Paint(0xffda96,LAMP,4.78f),32,10);
        }
        box({1270,1720,-2117},{642,89,360},14,chalk,2);
        box({1452,1627,-1869},{164,24,7},3,iron);
        for(int i=0;i<4;i++){
            float x=1403+i*29.f;
            box({x,1626,-1864},{24,17,6},2,i==1?tin:chalk);
        }
        stud({1514,1627,-1865},4,4,sage);
        box({1003,1627,-1870},{57,18,4},2,oldGold);
    }
    void handles(V o,bool vertical,float size){
        Scope local(g,Frame{o}.turn(Z,vertical?pi*.5f:0));
        for(float sign:{-1.f,1.f}){
            float x=sign*(size*.5f-12);
            stud({x,0,0},12,4,oldGold);
            stud({x,0,3},6,26,brass);
            stud({x,0,19},8,5,oldGold);
            g.oval({sign*size*.5f,0,31},vec(6),trim,14,8);
            Scope cap(g,Frame{{sign*(size*.5f-4),0,31}}.turn(Z,pi*.5f));
            band({},6,1.44f,oldGold,14,5);
        }
        g.rod({-size*.5f,0,31},{size*.5f,0,31},6.3f,brass,16);
    }
    void downlight(V p){
        Scope s(g,Frame{p});
        cylinder({0,-7,0},89,9,Paint(0xf3ecda,GLAZE,.482f),34,3);
        cylinder({0,-9,0},76,6,tin,34,2);
        band({0,-9,0},81,3.3f,slip);
        g.oval({0,-9,0},{68,5,68},Paint(0xffdaab,LAMP,4.08f),24,9);
    }
    void cornice(){
        // Finish the reveal over both bays and the step into the hall.
        for(float s:{-1.f,1.f}){
            float x=s>0?2300:-2100;
            box({x-s*26,2584,1206},{52,28,6981},4,chalk);
            box({x-s*49,2591,1206},{27,12,6981},3,chalk);
            box({x-s*22,2469,1206},{45,16,6981},4,sagewood);
            for(float z:{-865.f,1215.f})downlight({s*1278,2598,z});
        }
        for(float z:{-2262.f,4672.f}){
            box({100,2576,z},{4357,39,77},7,chalk);
            box({100,2548,z},{4351,21,57},4,sagewood);
        }
    }
};
} // namespace jf
