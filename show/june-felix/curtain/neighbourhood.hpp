#pragma once
#include "edit.hpp"
#include "../craft.hpp"

namespace jf::curtain {
// The heights and bays follow the street in look/exterior/world.ts.
// Each block has its own set-back, cornice line, and mix of unlit and
// occupied windows. Geometry facing the bakery is also in the glass.
struct WalkUps : Craft {
    using Craft::Craft;
    Paint coping{0xe2caa7,WALL,.798f},mortar{0xb49f88,WALL,.872f},
        lead{0x434342,STEEL,.616f},roofing{0x4e5358,WALL,.781f},
        copper{0x95673f,BRASS,.496f},patina{0x5f8278,STEEL,.477f},
        slate{0x535857,WALL,.77f},grid{0x213135,STEEL,.682f},
        cap{0xa78363,WALL,.823f};
    void rooftop(float width,float height,float depth,Dice& d,bool home){
        Scope upper(g,Frame{{0,height,0}});
        box({0,0,-depth*.5f},{width,172,depth},0,roofing);
        for(float s:{-1.f,1.f}){
            box({s*(width*.5f-94),137,-depth*.5f},{186,429,depth},1,mortar);
            box({s*(width*.5f-94),369,-depth*.5f},{251,38,depth+89},2,coping);
        }
        for(float z:{-depth+94,-92.f}){
            box({0,178,z},{width,416,179},3,mortar);
            box({0,394,z},{width+197,61,267},5,coping);
        }
        box({0,117,113},{width+153,168,213},4,cap);
        box({0,220,147},{width+209,86,324},4,coping);
        box({0,367,178},{width+268,194,391},7,coping);
        box({0,-208,110},{width+87,133,204},4,coping);
        box({0,-126,158},{width+137,32,197},3,copper);
        for(float x=-width*.5f+183;x<width*.5f-138;x+=319)
            box({x,-61,157},{174,239,201},0,mortar.tint(.949f));
        int chimney=home?3:1+int(d()*3);
        for(int i=0;i<chimney;i++){
            float h=d.range(821,1680),x=d.sym()*(width*.5f-696),z=-depth*(.52f+.31f*d());
            if(home)x=i==0?-6102.f:i==1?3987.f:5221.f;
            box({x,h*.5f,z},{616,h,510},0,Paint(0x85533e,BLOCK));
            box({x,h-81,z},{678,105,536},3,coping);
            box({x,h+28,z},{706,62,576},2,mortar);
            for(float s:{-1.f,1.f}){
                cylinder({x+s*133,h+22,z},91,207,crock,12);
                cylinder({x+s*133,h+204,z},117,49,crock,12);
                cylinder({x+s*133,h+250,z},73,7,ink,12);
            }
        }
        float x=home?3570.f:width*d.sym()*.258f;
        float rise=home?1760:d.range(731,2039);
        float w=home?2784.f:1847.f;
        {
            Scope headhouse(g,Frame{{x,0,-depth*.438f}});
            box({0,rise*.5f,0},{w,rise,2357},5,cap);
            box({0,rise+75,0},{w+343,141,2680},5,lead);
            box({0,rise+171,0},{w+371,51,2701},3,mortar);
            box({-327,rise*.439f,1201},{817,rise*.88f,86},3,lead);
            box({-327,rise*.63f,1256},{526,rise*.361f,42},3,grid);
            for(int i=0;i<7;i++)
                box({-327,rise*(.48f+.049f*i),1281},{497,8,29},1,patina);
            for(int j=0;j<4;j++)cylinder({(j-1.5f)*321,rise+181,-170},116,154,patina,14);
            // An analogue aerial with alternating elements and a loose guy.
            V base={w*.296f,rise+141,-689};
            float h=d.range(1550,3125);
            g.rod(base,base+Y*h,21,lead,8);
            Frame top=Frame{base+Y*(h-112)}.turn(Y,d.range(-1.481,1.35)).turn(X,.126f);
            Scope mast(g,top);
            g.rod({-923,0,0},{923,0,0},14,lead,7);
            for(int j=0;j<9;j++){
                float span=558.f-25*j;
                g.rod({201.f*(j-4),0,-span},{201.f*(j-4),0,span},10,iron,6);
            }
            g.rod({-784,0,0},{-784,380,0},12,lead,6);
            g.rod({-784,380,-593},{-784,380,593},11,lead,6);
        }
    }
    void tank(float y,float x,float z,float scale){
        Scope structure(g,Frame{{x,y,z},scale*X,scale*Y,scale*Z});
        for(int i=0;i<8;i++){
            Scope leg(g,Frame{}.turn(Y,i*pi*.25f));
            box({0,1166,1453},{141,2161,185},6,grid);
            box({0,147,1453},{318,166,331},7,slate);
            g.rod({0,373,1466},{1019,2007,1043},28,lead,7);
            g.rod({0,2007,1466},{1019,373,1043},28,lead,7);
        }
        cylinder({0,2063,0},1938,168,lead,48);
        cylinder({0,2218,0},1750,3410,walnut,60);
        Dice grain{5342};
        for(int i=0;i<74;i++){
            Scope stave(g,Frame{}.turn(Y,tau*i/74));
            box({0,3933,1743},{149,3393,74},4,oak.tint(grain.range(.736f,1.032f)));
        }
        for(int i=0;i<9;i++){
            float y=2372+powf(i/8.f,1.36f)*3106;
            band({0,y,0},1786,26,grid,46,6);
        }
        spin({},{{0,5607},{1924,5607},{1943,5633},{1938,5688},{102,6538},{0,6561}},patina,43);
        band({0,5678,0},1931,36,copper,52,6);
        for(int i=0;i<19;i++){
            Scope seam(g,Frame{}.turn(Y,tau*i/19));
            g.rod({0,5677,1941},{0,6548,101},16,lead,7);
        }
        cylinder({0,6504,0},77,167,copper,15);
        Scope ladder(g,Frame{}.turn(Y,.72f));
        for(float d:{-1.f,1.f})g.rod({231*d,122,1983},{231*d,6240,1983},25,lead,8);
        for(int i=0;i<22;i++)g.rod({-256,337+279.f*i,1983},{256,337+279.f*i,1983},17,lead,6);
    }

    void daylight(V place,float w,float h,Dice& r,bool shutters,bool nearby){
        Scope bay(g,Frame{place});
        float v=r(),shade=r(),curtain=r(),emission=v<.184f?r.range(1.22f,3.89f):0;
        Paint cold(mix(rgb(0x182031),rgb(0x648595),.218f+.532f*v),DISPLAY,.193f);
        box({0,0,8},{w+138,h+149,133},0,mortar);
        box({0,0,77},{w+27,h+43,66},0,grid);
        g.patch(1,1,[&](float u,float y){
            return Vertex(V{(u-.5f)*w,(y-.5f)*h,112},cold,Q{u,y,shade,emission},Z);
        });
        box({0,-h*.5f-72,134},{w+292,163,302},0,coping);
        box({0,h*.5f+117,72},{w+236,144,216},0,coping);
        if(nearby){
            for(float d:{-1.f,1.f}){
                box({d*(w*.5f+72),32,91},{107,h+175,197},0,coping);
                box({d*w*.193f,0,151},{57,h,96},1,grid);
            }
            box({0,h*.206f,147},{w,58,79},1,grid);
            box({0,h*.5f+182,112},{w+339,46,278},1,mortar);
            if(shutters&&curtain<.617f){
                for(float s:{1.f,-1.f}){
                    box({s*(w*.5f+267),0,40},{326,h+72,88},3,patina);
                    for(int k=0;k<12;k++)
                        box({s*(w*.5f+267),h*(k/12.f-.437f),88},{284,27,51},0,pineColor());
                }
            }
        }
    }
    Paint pineColor(){return Paint(0x30504a,WOOD);}
    void block(float x0,float x1,float z,int levels,Paint face,uint32_t seed,bool across=false,bool close=false){
        float width=x1-x0,center=(x0+x1)*.5f;
        float h=3200.f*levels,depth=across?9322:12100;
        Scope house(g,Frame{{center,street,z}}.turn(Y,across?0:pi));
        Dice d{seed};
        box({0,h*.5f,-depth*.5f},{width,h,depth},0,face);
        int n=int(roundf(width/3044));
        float bay=width/n;
        for(int floor=0;floor<levels;floor++){
            float y=3200*floor;
            for(int j=0;j<n;j++){
                float x=-width*.5f+(j+.5f)*bay;
                float w=(seed%3)?1522:1692;
                daylight({x,y+1543,0},w,floor?1486:1944,d,seed%3==1,close);
                if(floor==0&&j==n-1){
                    box({x,1267,171},{1520,2237,174},2,pineColor());
                    box({x,1561,261},{998,926,121},2,grid);
                    box({x,122,296},{1994,213,743},7,slate);
                }
                if(!floor&&j<n-1){
                    Paint shade=seed%3==0?crock:seed%3==1?ochre:sage;
                    Scope shadeBar(g,Frame{{x,2564,382}}.turn(X,.3f));
                    box({},{bay-61,172,1128},9,shade);
                }
            }
            if(!floor||face.kind==WALL){
                box({0,y+3131,42},{width,107,91},0,coping);
                box({0,y+2989,33},{width,74,87},0,mortar);
            }
            for(float s:{1.f,-1.f}){
                box({s*(width*.5f-144),y+1514,63},{231,3022,127},0,mortar.tint(.912f));
                for(int k=0;k<6;k++)
                    box({s*(width*.5f-144),y+238+510*k,82},{258,421,145},0,coping);
            }
        }
        rooftop(width,h,depth,d,false);
        if(seed%2) tank(h,-.216f*width,-2451,.644f);
    }
    void build(){
        // Enclose the returns and roof. Keep both hero rooms hollow.
        Dice d{25376};
        {
            Scope house(g,Frame{{-750,street,front}}.turn(Y,pi));
            for(float s:{-1.f,1.f})
                box({s*7412,11200,-6998},{173,22400,14000},0,Paint(0x9c513a,BLOCK));
            box({0,11200,-13892},{14997,22400,204},0,Paint(0x8e5038,BLOCK));
            rooftop(15000,22400,14000,d,true);
            tank(22400,-3950,-6640,.981f);
        }
        block(-20202,-8280,-2988,5,Paint(0x577e78,WALL),193,false,true);
        block(6784,19504,-2411,9,Paint(0xbd8045,BLOCK),817,false,true);
        block(-33015,-20211,-2684,8,Paint(0x874653,BLOCK),416);
        block(19514,31101,-2813,6,Paint(0x66768d,WALL),552);
        // The junction opens a long path for sunlight between buildings.
        block(-2043,9620,-16603,4,Paint(0x9b664a,BLOCK),43,true);
        block(9702,24600,-16819,3,Paint(0x89908d,WALL),56,true);
        block(-23960,-10467,-17010,3,Paint(0x7b7771,WALL),34,true);
        block(-36239,-24036,-16375,5,Paint(0x985e49,BLOCK),129,true);
    }
};
} // namespace jf::curtain
