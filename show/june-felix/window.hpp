#pragma once
#include "craft.hpp"

namespace jf {
// The jambs, the sill and the plumbing under the window are one unit.
// Everything here is static and participates in the two lighting bakes.
struct WindowWall : Craft {
    using Craft::Craft;
    Paint enamel{0xe6d9c6,GLAZE,.49},copper{0xb1704f,BRASS,.46},aged{0x8e6442,BRASS,.45};
    void footing(V foot,float dir){
        Scope local(g,Frame{foot});
        for(float z:{-54.f,54.f}){
            g.curve({Q{dir*9,9,z*1.13f,15},Q{dir*6,32,z*1.11f,14},Q{0,84,z,12},
                     Q{0,115,z*.93f,19},Q{0,142,z*.76f,23}},enamel,15,12,X,.75f);
            box({dir*9,7,z*1.13f},{32,14,40},5,enamel);
        }
    }
    void riser(float x,float y,int side){
        // Feed and return are different lengths. Real elbows turn down
        // to two collars on the floorboards behind the feet.
        float s=float(side);
        float tip=x+54*s;
        float z=-2181;
        Paint patina(0x576860,BRASS,.63);
        cylinder({tip,0,z},36,11,aged,22,2);
        band({tip,8,z},29,3,brass);
        cylinder({tip,10,z},21,20,copper,20,3);
        cylinder({tip,28,z},15,y-62,copper);
        if(y>300)for(float h:{54.f,438.f}){
            cylinder({tip,h,z},17,32,copper.tint(.87f));
            band({tip,h+30,z},16.5f,2,patina,17,6);
        }
        g.curve({Q{tip,y-53,z,16},Q{tip,y-28,z,18},Q{tip-s*7,y-9,z,20},
                 Q{tip-s*25,y,z,18},Q{tip-s*58,y,z,17}},copper,16,14,Z);
        cylinder({tip,y-49,z},19,12,aged,18,2);
        if(side>0)return;
        // Brass gate and wheel casting with a dark red enamel rim.
        spin({tip,y-24,z},{{17,0},{22,5},{27,18},{27,31},{16,45},{15,61},
                              {21,61},{21,72},{8,72},{8,98}},aged,22);
        cylinder({tip,y+45,z},21,14,brass,6,1);
        V center={tip,y+73,z};
        auto oxide=Paint(0x954237,GLAZE,.33);
        band(center,38,6.5f,oxide,28,9);
        cylinder(center-7*Y,14,16,oxide,16,3);
        cylinder(center+9*Y,8,5,brass,6);
        for(int k=0;k<5;k++){
            float t=k*tau/5;
            g.rod(center,center+V{36*cosf(t),0,36*sinf(t)},5,oxide,8);
        }
    }
    void radiator(){
        for(int i=0;i<18;i++){
            float x=-1320.f+i*67;
            // Narrow waists between the cast columns let light through.
            Paint m=enamel.tint(1+.012f*sinf(i*2.11f));
            box({x,418,-2182},{50,631,149},24,m,2);
            for(float y:{156.f,680.f}){
                box({x,y,-2182},{56,110,157},26,m,2);
                box({x,y,-2109},{32,64,20},9,m);
            }
            box({x,418,-2108},{29,510,26},13,m);
            box({x,418,-2096},{14,484,7},3,m);
            if(i==1||i==16)footing({x,0,-2182},i==1?-1:1);
        }
        for(int s:{-1,1})for(float y:{156.f,680.f}){
            float x=s<0?-1342:-159;
            Frame axis=Frame{{x,y,-2181}}.turn(Z,-s*pi*.5f);
            Scope tube(g,axis);
            cylinder({0,-572,0},34,601,enamel,24,3);
            band({0,16,0},34,4,enamel);
            // Outboard nuts, washers and two closed bleed plugs.
            cylinder({0,25,0},31,14,enamel.tint(.85f),6,1.1f);
            cylinder({0,38,0},27,10,aged,18);
            bool pipe=(s<0)==(y>300.f);
            if(pipe){
                cylinder({0,45,0},19,34,copper,18);
                cylinder({0,50,0},26,18,brass,6,2);
            }else{
                cylinder({0,47,0},23,9,enamel,16,2);
                cylinder({0,56,0},10,8,aged,6);
                box({0,64,0},{1.7f,1,13},.36f,carbon);
            }
        }
        riser(-1413,680,-1);riser(-88,156,1);
    }
    void curtain(float sign){
        auto dye=Paint(sign<0?0x82949e:0x748b98,CLOTH,.72);
        auto trim=Paint(0xabc0c0,CLOTH,.65);
        float phase=sign>0?.37f:1.242f;
        auto point=[&](float u,float v){
            float drape=1-v;
            float fold=tau*4.79f*u+.71f*v+phase+.26f*sinf(11*u+3*v);
            float width=158+79*sq(drape)+5*sinf(7*v+phase);
            float x=-750+sign*(877-width*u+4*sinf(fold-.62f));
            float y=995+1194*v+(9*sinf(fold)-11*sinf(4.56f*u)+7*u*sign)*drape;
            float z=-2199+(22+9*drape)*sinf(fold)+4.4f*sinf(2*fold+1.72f)+6*cosf(6*v+2.2f*u)-14*sq(drape);
            return V{x,y,z};
        };
        g.patch(113,26,[&](float u,float v){
            float fade=ss(.11f,.015f,u)+.54f*ss(.928f,1,u)+.54f*ss(.032f,0,v);
            Paint color=dye.tint(1-.18f*fade+.064f*sinf(12*u+2*v+phase));
            return Vertex(point(u,v),color,Q{u*581,v*1198,0,0});
        },false,-sign);
        for(float d:{0.f,.009f,.028f}){
            g.tube(112,6,[&](float u){
                return four(point(u,d)+Z*1.2f,d==0?2.35f:1.5f);
            },d==0?dye:trim,Y);
        }
        for(float u:{.017f,.974f,1.f})
            g.tube(28,7,[&](float v){return four(point(u,v)+1.41f*Z,u==1?2.31f:1.34f);},u==1?dye:trim,X);
    }
    void trim(){
        // Stepped reveal and lower sash catches.
        box({-750,856,-2217},{1908,18,151},6,enamel);
        box({-750,877,-2122},{1964,12,23},5,enamel.tint(.88f));
        for(float x:{-1650.f,-1050.f,-450.f,150.f}){
            for(float s:{-1.f,1.f})
                box({x+27*s,1403,-2261},{11,930,14},4,carbon);
            box({x,937,-2250},{73,46,27},5,night);
        }
        for(float x:{-1298.f,-729.f,-163.f}){
            box({x,946,-2252},{88,14,18},3,iron);
            box({x,952,-2242},{34,15,21},4,aged);
            g.rod({x,958,-2239},{x+27,972,-2240},5,brass,10);
        }
        for(float s:{-1.f,1.f})curtain(s);
        // A braided blind pull just inside the right return.
        auto cord=Paint(0xc7b69e,CLOTH);
        for(int j=0;j<2;j++){
            float x=-76.f+13*j, y=1439.f+j*61;
            g.curve({Q{x,2121,-2141,1.9f},Q{x,2073,-2138,1.76f},Q{x-3,y+90,-2137,1.8f},
                     Q{x-3,y,-2137,1.8f}},cord,13,6,X);
            spin({x-3,y-30,-2137},{{1,0},{8,0},{9,3},{5,22},{3,33},{0,34}},honey,10);
        }
    }
};
} // namespace jf
