#pragma once
#include "../craft.hpp"

namespace jf::curtain {
// Pelargoniums and trailing ivy rooted in the same trough. Leaves curl
// around their ribs and the flower clusters lean out towards the light.
struct Planter : Craft {
    using Craft::Craft;
    Paint clay{0xb25e42,MATTE,.826f},black{0x1d2d2c,STEEL,.54f},
          garden{0x342620,MATTE,.97f},wood{0x35514e,WOOD,.597f},
          lemon{0xf0be5e,MATTE,.478f},stem{0x637735,LEAF,.768f};

    void leaf(V at,V tip,V across,float width,float curl,Paint paint,bool ivy){
        V d=tip-at,side=unit(cross(d,across));
        V n=unit(cross(side,d));
        g.patch(4,6,[&](float u,float v){
            float s=2*u-1;
            float blade=powf(std::max(0.f,sinf(pi*v)),ivy?.75f:.48f);
            float lobes=ivy?1.056f+.19f*sinf(5*pi*v):1.014f+.102f*cosf(6*pi*v);
            float half=width*(.005f+blade*lobes*(1.41f-.826f*v));
            V p=at+d*v+side*(s*half)+n*(width*curl*sinf(pi*v)+half*.32f*fabsf(s));
            float rim=.071f+.929f*ss(.18f,.49f,fabsf(s));
            return Vertex(p,paint.tint(.991f-.115f*rim+.16f*v),Q{s,v,11,0});
        });
    }
    void bloom(V at,float size,Paint color,Dice& d){
        for(int i=0;i<8;i++){
            float a=i*2.39996f;
            float h=sqrtf((i+.5f)/8);
            V radial={cosf(a),0,sinf(a)};
            V direction=unit(radial*h+Y*(1-.83f*h)-Z*.53f);
            Frame f=Frame::look(at+size*direction,direction).turn(Z,d.sym());
            float r=size*d.range(.433f,.711f);
            Scope floret(g,f);
            g.rod({0,0,0},{0,0,-size},1.38f,stem,4);
            for(int j=0;j<5;j++){
                float t=tau*j/5.f;
                V along={cosf(t),sinf(t),0},across=cross(Z,along);
                g.patch(2,3,[&](float u,float v){
                    float f=.67f*root(1-sq(1.93f*v-1));
                    float s=(2*u-1)*f;
                    V pos=r*(along*v+across*s+Z*(.263f*s*s+.247f*v-.102f*v*v));
                    return Vertex(pos,color.tint(.683f+.384f*v),Q{u,v,12,0});
                },false,-1);
            }
            g.oval({0,0,3},{r*.242f,r*.242f,r*.168f},lemon,5,3);
        }
    }
    void trail(V o,Dice& d,int count,float length){
        float swing=d.range(-125,145),phase=d.range(0,pi);
        auto stalk=[&](float t){
            return o+V{t*swing+53*sinf(t*5+phase),87*sinf(2.37f*t)-length*t*t,
                       -36-147*sinf(t*1.9f)-49*sinf(t*pi)};
        };
        g.tube(21,6,[&](float u){return four(stalk(u),3.24f-1.67f*u);},stem,X);
        for(int i=0;i<count;i++){
            float t=(i+d()*.27f)/count;
            V start=stalk(t);
            float sign=i%2?1:-1;
            float r=d.range(48,111)*(1-.56f*t*t);
            V dir=unit(V{sign*d.range(.458f,1.3f),d.sym()*.63f-.46f,d.range(-.8f,.23f)});
            V p=start+r*dir;
            Paint tone(mix(rgb(0x1d4832),rgb(0x8eae43),d()),LEAF,.639f);
            leaf(start,p,Y*.49f-Z,r*.406f,d.range(-.41f,.59f),tone,true);
        }
    }
    void crown(V o,Dice& d,Paint dye){
        for(int i=0;i<17;i++){
            float a=2.39996f*i;
            V spread={sinf(a),0,cosf(a)};
            float h=d.range(34,193);
            V tip=o+spread*d.range(37,102)+Y*h;
            g.tube(4,4,[&](float u){
                return four(mix(o,tip,u)+Y*(16*sinf(pi*u)),2.838f-.94f*u);
            },stem,X);
            Paint color(mix(rgb(0x20412a),rgb(0x879b43),d()),LEAF,.687f);
            V axis=unit(spread+Y*d.range(-.831f,.481f));
            leaf(tip,tip+axis*d.range(59,108),Y-.22f*Z,d.range(37,68),d.range(.071f,.466f),color,false);
        }
        if(d()>.812f)return;
        V end=o+Y*d.range(186,321)+X*d.sym()*68-Z*d.range(0,74);
        g.curve({four(o,4.7f),four(mix(o,end,.61f)+X*d.sym()*46,3.3f),four(end,2.7f)},stem,6,5,X);
        bloom(end,d.range(23,41),dye.tint(d.range(.836f,1.13f)),d);
    }
    void build(int seed){
        Dice d{uint32_t(3621*seed)};
        Paint trough=seed%2?wood:clay;
        Paint color=seed%3?Paint(0xe34631,LEAF):Paint(0xf4deb1,LEAF);
        box({0,958,-153},{1379,124,248},4,trough);
        box({0,1020,-153},{1442,34,294},5,trough.tint(1.19f));
        box({0,1039,-153},{1406,11,261},3,garden);
        for(float x:{-593.f,0.f,593.f}){
            box({x,884,-127},{36,37,428},4,black);
            box({x,949,-334},{36,146,23},6,black);
            g.curve({Q{x,851,-12,14},Q{x,826,-176,14},Q{x,756,-213,13},Q{x,692,-118,11}},black,9,7,X);
        }
        for(int i=0;i<9;i++)
            crown({-572.f+i*141+d.sym()*38,1045,-148+d.sym()*67},d,color);
        for(int i=0;i<5;i++)
            trail({d.range(-581,591),1048,-195},d,15,d.range(182,455));
    }
};
} // namespace jf::curtain
