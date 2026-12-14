#pragma once
#include "edit.hpp"
#include "../craft.hpp"

namespace jf::curtain {
constexpr float kerb=-6420,opposite=-13820,road=street-24;
inline float roadCrown(float z){
    float u=ramp(kerb,opposite,z);
    return road+201*u*(1-u);
}
struct Pavement : Craft {
    using Craft::Craft;
    Paint granite{0xb2aba0,TILE,.861},sandstone{0xaa9585,WALL,.864},
          joint{0x4a4040,MATTE,.933},drain{0x484344,STEEL,.738},
          weathered{0x655446,STEEL,.596},tarmac{0x474852,NEIGHBOUR,.736},
          lead{0x27343a,STEEL,.53},gilt{0xc49354,BRASS,.39};

    void gutter(float x){
        float z=kerb-239;
        Scope rim(g,Frame{{x,roadCrown(z)+9,z}}.turn(X,.024f));
        box({0,-15,0},{668,30,376},6,drain);
        box({0,0,0},{632,3,341},.5f,ink.tint(.369f));
        for(int i=-10;i<=10;i++){
            float u=i*29.3f;
            box({u,4,0},{13,14,352},3,weathered);
        }
        for(float s:{1.f,-1.f}){
            box({313*s,3,0},{33,13,361},3,drain);
            box({0,5,161*s},{667,14,27},3,drain);
            box({0,4,47*s},{645,12,16},3,drain.tint(1.33f));
            for(int k=0;k<3;k++)
                cylinder({312*s,11,130.f*(k-1)},6.1f,4,weathered,6);
        }
    }
    void cover(float x,float z){
        float tilt=.027f*(1-2*ramp(kerb,opposite,z));
        Scope cap(g,Frame{{x,roadCrown(z)+3,z}}.turn(X,tilt).turn(Y,.33f));
        cylinder({},367,7,weathered,56);
        cylinder({0,3,0},358,7,ink,56);
        cylinder({0,7,0},332,6,drain,56);
        for(float r:{76.f,287.f,306.f,335.f,361.f})
            band({0,9,0},r,4,weathered,54,5);
        for(int j=0;j<5;j++){
            int count=12+j*5;
            float r=102+41.f*j;
            for(int i=0;i<count;i++){
                Scope lug(g,Frame{}.turn(Y,(i+.5f*(j%2))*tau/count));
                box({0,12,r},{32,5,11},1,drain.tint(1.175f));
            }
        }
        for(float s:{-1.f,1.f}){
            cylinder({318*s,9,0},9,4,ink,9);
            cylinder({318*s,9,18},9,4,ink,9);
        }
    }
    void asphalt(){
        // A shallow crown instead of a flat card. Keep adjacent patches
        // watertight. Paint, tar and aggregate use world coordinates.
        for(int i=-6;i<6;i++){
            g.patch(8,22,[&](float u,float v){
                float z=mix(kerb+76,opposite-77,v);
                return Vertex(V{(i+u)*8800,roadCrown(z),z},tarmac);
            });
        }
        gutter(-3131);
        gutter(2347);
        gutter(8312);
        cover(172,-8982);
        cover(-5636,-12070);
    }
    void slabs(float edge,float side){
        Dice d{side==1?7123u:63164u};
        box({0,flagstone-192,edge+side*1920},{97401,245,3778},0,joint);
        for(int i=-13;i<14;i++){
            float x=i*1162.f-113;
            float top=flagstone+d.range(-1.076f,1.2f);
            box({x,top-107,edge+side*99},{1159,214,198},11,granite.tint(d.range(.87,1.13)),2);
            for(int j=0;j<3;j++){
                float z=edge+side*(780+j*1160.f);
                float y=flagstone-59+d.range(-1.44f,.251f);
                if(side>0&&fabsf(school.x-x)<741)y=flagstone-59;
                Paint slab=sandstone.tint(d.range(.93,1.084f));
                if(side<0)slab=slab.tint(.862f);
                box({x+581*(j%2),y,z},{1158,118,1157},5,slab,2);
            }
            if(side>0)box({x,flagstone-58,edge+3782},{1158,116,217},3,granite);
        }
        for(float s:{-1.f,1.f})box({s*31942,flagstone-59,edge+side*1889},{33326,118,3782},0,sandstone);
    }
    void leaf(V o,float size,float angle,float curl,int which){
        static constexpr unsigned colors[]={0xaa5528,0x89411f,0xcfa03c,0xe7ad45,0xd76e33,0x936335,0x847850};
        Scope pose(g,Frame{o}.turn(Y,angle));
        Paint dye(colors[which],LEAF,.651f);
        auto pos=[&](float u,float t){
            float width=profile((const P[]){{0,0},{.142f,.299f},{.25f,.442f},{.43f,.336f},
                    {.533f,.505f},{.639f,.263f},{.798f,.161f},{.966f,.034f},{1,0}},t);
            float across=(2*u-1)*width;
            float side=across*(1+.063f*sinf(t*11+angle));
            float ridge=fabsf(across)*(.18f+.109f*cosf(3*t+angle));
            float cupped=.007f+ridge+curl*sq(t-.469f);
            return size*V{side+.031f*sinf(t*pi),cupped,t-.438f+.087f*fabsf(side)};
        };
        g.patch(6,12,[&](float u,float t){
            float band=1+.083f*sinf(19*t+7*fabsf(u-.5f));
            return Vertex(pos(u,t),dye.tint((.744f+.283f*t)*band),Q{u,t,which+3.f,0});
        },false,-1);
        g.rod(pos(.5f,0),pos(.5f,0)+size*V{.008f,.016f,-.212f},size*.009f,oak,5);
    }
    void litter(){
        Dice d{29452};
        for(int i=0;i<314;i++){
            float x=d.range(-9854,12482);
            float z=kerb-d.range(86,1472);
            if(i%4)z=kerb-76-783*sq(d());
            if(i%11==0)z=kerb-d.range(1500,6700);
            bool verge=i%6==0;
            if(verge)z=kerb+d.range(40,1512);
            if(fabsf(x-school.x)<319&&fabsf(z-school.z)<259)continue;
            float y=verge?flagstone:roadCrown(z);
            leaf({x,y+2,z},d.range(43,111),d.range(0,tau),d.range(.167f,.603f),int(d()*7)%7);
        }
    }
    void castIron(float x){
        Scope post(g,Frame{{x,flagstone,kerb+366}});
        spin({},{{0,0},{204,0},{206,28},{187,36},{177,86},{167,109},
                 {145,124},{137,144},{128,432},{119,536},{129,556},{132,579},{96,619},
                 {79,661},{76,773},{73,959},{65,4042},{86,4074},{86,4146},{63,4193},
                 {63,4565},{72,4571},{72,4616},{55,4623},{46,4697},{0,4738}},lead,27);
        for(float y:{121.f,540.f,577.f,4126.f,4584.f})
            band({0,y,0},y<300?148:y<600?129:y<4400?82:72,6,gilt,22,6);
        for(int i=0;i<11;i++){
            Scope rib(g,Frame{}.turn(Y,tau*i/11));
            g.rod({0,115,137},{0,505,123},8,lead,6);
        }
        g.curve({Q{0,4218,0,43},Q{0,4402,-240,33},Q{0,4707,-691,26},
                 Q{0,4700,-1041,23},Q{0,4551,-1071,21}},lead,24,11,X);
        g.curve({Q{0,4080,0,24},Q{0,4267,-353,23},Q{0,4632,-523,16}},lead,12,9,X);
        g.curve({Q{0,4242,-349,17},Q{0,4366,-381,17},Q{0,4456,-544,16},
                 Q{0,4413,-627,17},Q{0,4342,-593,13}},lead,17,8,X);
        Scope bell(g,Frame{{0,4245,-1071}});
        spin({},{{0,0},{219,0},{247,6},{248,18},{241,27},{203,38},{164,69},{113,132},
                 {92,168},{76,182},{75,221},{54,245},{47,277},{22,301}},lead,32);
        band({0,8,0},249,6,gilt,34);
        g.oval({0,0,0},{192,86,192},Paint(0xd1b286,LAMP),26,10);
        for(int i=0;i<5;i++){
            Scope shield(g,Frame{}.turn(Y,tau*i/5));
            g.rod({0,-2,213},{0,-101,17},5,lead,7);
        }
        band({0,-83,0},108,6,lead,24,5);
    }
    void build(){
        asphalt();
        slabs(kerb,1);
        slabs(opposite,-1);
        litter();
        for(float x:{-13916.f,-3561.f,8849.f,22184.f})castIron(x);
    }
};
} // namespace jf::curtain
