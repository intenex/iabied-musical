#pragma once
#include "properties.hpp"

namespace jf {
struct Apartment : Craft {
    using Craft::Craft;
    Paint plaster{0x535764,WALL},blue{0x3e505f,WALL},mint{0x567d71,GLAZE,.46},
          putty{0xd7c4a1,GLAZE,.51},grout{0x89857e,WALL},tile{0xe3dac4,TILE,.29},
          floor{0xaa7655,WOOD,.44},terracotta{0xa6462e,GLAZE,.48},dusk{0x373d4c,WALL};
    void table(){
        // A maple butcher block with bullnose edge and splayed legs.
        vector<Pair> contour={{0,0},{456,0},{514,0},{535,.6f},{543,3},{548,7},{550,14},
                              {550,27},{549,32},{546,35},{542,37},{536,38},{510,38},{434,38},{0,38}};
        g.patch(52,int(contour.size())-1,[&](float u,float v){
            int k=roundf(v*(contour.size()-1));
            int i=int(roundf(u*52))%52;
            float angle=(i/13+(i%13)/12.f)*pi*.5f;
            float sx=i<26?1:-1,sz=(i<13||i>=39)?1:-1;
            auto p=contour[k];
            float d=p.x,e=390*d/550,r=61*d/550;
            V o={sx*(d-r)+r*sinf(angle),592+p.y,sz*(e-r)+r*cosf(angle)};
            V uv={o.z,o.x,o.y};
            V normal=k<=2?-Y:k>=11?Y:V{};
            return Vertex(o,Paint(0xe0b78c,WOOD,.405),four(uv,1),normal);
        },true);
        for(float s:{-1.f,1.f}){
            box({0,557,324*s},{970,76,28},3.2,honey);
            box({470*s,557,0},{32,76,662},3,honey);
            box({0,571,341*s},{953,4,4},1.2,maple);
            for(float t:{-1.f,1.f}){
                Scope leg(g,Frame{{485*s,593,330*t}}.turn(Z,.035f*s).turn(X,-.036f*t));
                box({0,-299,0},{57,598,57},6.3,honey,2);
                box({0,-88,0},{59,11,59},4,honey.tint(.88f));
                stud({0,-37,28},6,2,oak);
            }
        }
    }
    void chair(V placement,bool yellow){
        Frame f=Frame{{placement.x,0,placement.y}}.turn(Y,placement.z);
        Scope local(g,f);
        Paint wood=yellow?Paint(0xcb8b3b,WOOD,.46):Paint(0x905338,WOOD,.46);
        box({0,379,0},{431,39,413},19,wood,3);
        for(float s:{-1.f,1.f}){
            for(float t:{-1.f,1.f}){
                V a={s*166,372,t*153},b={s*199,0,t*188};
                g.tube(6,14,[&](float u){return four(mix(a,b,u),21-8*u);},wood);
            }
            g.rod({183*s,171,-172},{183*s,171,172},12,wood);
            g.rod({-182,207,168*s},{182,207,168*s},10,wood);
            g.curve({Q{188*s,359,-157,20},Q{188*s,571,-191,19},Q{188*s,800,-206,19}},wood,12,14);
        }
        for(int j=-2;j<=2;j++){
            float x=j*57;
            g.curve({Q{x,392,-158,14},Q{x,572,-213,14},Q{x,740,-228,13}},wood,12,12,X,.59f);
        }
        g.patch(24,24,[&](float u,float v){
            float x=u*2-1;
            float angle=v*tau;
            float a=copysignf(powf(fabsf(sinf(angle)),.39f),sinf(angle));
            float b=copysignf(powf(fabsf(cosf(angle)),.39f),cosf(angle));
            V p={215*x,762+60*a-10*x*x,-237+33*x*x+18*b};
            return Vertex(p,wood,four(p));
        });
        for(float s:{-1.f,1.f}){
            box({214*s,751,-204},{10,120,33},5,wood,2);
            stud({188*s,749,-196},7,4,wood.tint(.67f));
        }
    }
    void pendant(){
        Scope s(g,Frame{{0,1820,0}});
        cylinder({0,160,0},6,620,carbon);
        cylinder({0,737,0},69,41,iron);
        cylinder({0,186,0},52,87,brass,32,8);
        spin({},{{270,4},{269,17},{264,37},{244,83},{208,128},{163,163},
                 {100,192},{58,201},{46,209},{0,210}},Paint(0x9e7043,BRASS,.37),72);
        spin({},{{0,205},{58,198},{100,189},{160,159},{203,125},{240,83},{260,37},{266,17},{266,4}},Paint(0xffc576,LAMP,1.86),72);
        band({0,6,0},269,4,brass,76,9);
        cylinder({0,81,0},37,108,white);
        g.oval({0,31,0},{74,86,74},Paint(0xffdfab,LAMP,6.6f),44,22);
    }
    void fixed(){
        table();
        size_t start=g.v.size();
        pendant();
        environment();
        scenery(start);
    }
    void scenery(size_t start){
        for(size_t i=start;i<g.v.size();i++)g.v[i].p.w+=32;
    }
    void action(const Action& a){
        chair(a.chair[0],false);chair(a.chair[1],true);
        size_t start=g.v.size();
        openings(a);
        scenery(start);
    }
    void environment(){}
    void openings(const Action& a){}
};
} // namespace jf
