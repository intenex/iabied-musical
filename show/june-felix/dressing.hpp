#pragma once
#include "craft.hpp"

namespace jf {
// All these objects are local to their wall. +Z points out of the wall,
// +X right, so they can move with a different floor plan.
struct Dressing : Craft {
    using Craft::Craft;
    Paint trim{0xe7d1aa,GLAZE,.56},enamel{0x638285,GLAZE,.44};
    void books(V p,int count,int seed=1768){
        Dice rnd{uint32_t(seed)};
        constexpr unsigned covers[]={0xa86534,0x852f28,0xb99a65,0x3d6273,0x355b55,0x965744,0xe8d4ae};
        for(int i=0;i<count;i++){
            auto paint=Paint(covers[int(rnd()*7)%7],CLOTH);
            float w=rnd.range(23,47),d=rnd.range(128,182),h=rnd.range(153,263);
            if(i+1==count)p.x+=38;
            Scope s(g,Frame{p+X*(w*.5f)}.turn(Z,i+1==count?.166f:rnd.sym()*.008f));
            box({0,h*.5f,0},{w,h,d},3,paint);
            box({0,h*.5f,d*.5f},{w*.957f,h,9},4,paint);
            box({0,h,0},{w-6,1,d-8},.3f,trim);
            for(float j:{.08f,.872f}){
                box({0,h*j,d*.5f+4.5f},{w-6,3,1},0,brass);
                box({0,h*j+5,d*.5f+4.5f},{w-6,1,1},0,brass);
            }
            int lines=1+int(rnd()*4);
            for(int j=0;j<lines;j++)box({0,h*.781f-7*j,d*.5f+4.5f},{w*rnd.range(.33f,.78f),3,1},0,trim);
            stud({0,h*.17f,d*.5f+4.6f},w*.162f,1,brass,8);
            p.x+=w+2.8f;
        }
    }
    void frame(V p,float w,float h,Page page,Paint stain){
        float l=std::min(w,h)*.048f;
        box(p,{w,h,27},3,stain);
        for(float s:{-1.f,1.f}){
            box(p+X*(.5f*(w-l)*s)+Z*15,{l,h,13},3,stain);
            box(p+Y*(.5f*(h-l)*s)+Z*15,{w-2*l,l,13},3,stain);
        }
        box(p+Z*14,{w-2*l,h-2*l,2},0,linen);
        card(p+Z*15.5f,w-4*l,h-4*l,page);
    }
    void dial(V o,float time){
        Scope s(g,Frame{o});
        for(int i=0;i<3;i++){
            float a=i==0?time/12:i==1?time:time*60;
            Scope at(g,Frame{{0,0,53.f+4*i}}.turn(Z,-tau*a));
            float height=i?111:73;
            float width=i==0?11:i==1?7:2;
            box({0,height*.5f-11,0},{width,height+22,3},1,i==2?coral:carbon);
            if(i==2)stud({0,-23,0},6,2,coral);
        }
        stud({0,0,62},9.3f,7,brass);
    }
    void clock(V o){
        Scope s(g,Frame{o});
        stud({0,0,0},159,41,walnut,60);
        stud({0,0,21},149,22,brass,60);
        stud({0,0,34},141,13,trim,60);
        {
            Scope rim(g,Frame{{0,0,46}}.turn(X,pi*.5f));
            band({},145,4.1f,brass,61,7);
        }
        for(int i=0;i<60;i++){
            Scope at(g,Frame{{0,0,47}}.turn(Z,tau*i/60));
            bool hour=i%5==0;
            box({0,hour?120.f:127.f,0},{hour?7.f:2.f,hour?19.f:6.f,1},0,carbon);
        }
    }
    void light(V o,float power){
        Scope s(g,Frame{o});
        stud({},78,23,walnut);
        stud({0,0,15},63,38,brass);
        g.curve({Q{0,0,47,12},Q{0,0,137,11},Q{0,18,161,11},Q{0,50,161,11}},brass,12,9,X);
        cylinder({0,35,161},55,21,brass);
        // Opal shade between stepped brass rings, with a fluted outside.
        g.patch(104,22,[&](float u,float v){
            float a=tau*u;
            float r=profile((const P[]){{0,49},{.07f,63},{.27f,97},{.51f,108},{.73f,95},{.94f,56},{1,57}},v);
            float ribs=.5f+.5f*cosf(26*a);
            r+=2.7f*ribs;
            V p={r*sinf(a),54+178*v,161+r*cosf(a)};
            float w=power*(.69f+.277f*sinf(v*pi)+.13f*ribs);
            return Vertex(p,Paint(0xffd494,LAMP,w));
        },true);
        band({0,232,161},57,4,brass);
        g.rod({24,38,161},{24,-134,161},1.7f,brass,5);
        g.oval({24,-139,161},{5,11,5},brass,9,6);
    }
    void corridor(){
        // Close both ends of the landing, including oblique views from
        // the breakfast table past the open door.
        for(float s:{-1.f,1.f}){
            Scope side(g,Frame{{s*2684,0,-967}}.turn(Y,-s*pi*.5f));
            box({0,1291,0},{2111,2745,79},0,Paint(0x9f8472,WALL));
            box({0,404,62},{2111,822,48},0,Paint(0x593d3d,WALL));
            box({0,811,82},{2111,43,43},4,oak);
            box({0,64,86},{2111,123,49},4,walnut);
            frame({-208,1390,63},556,710,LANDSCAPE,walnut);
            light({351,1463,31},2.35f);
        }
        box({0,2621,-920},{5612,64,2318},0,linen);
        box({0,79,-1925},{5524,148,77},4,walnut);
        for(int k=-8;k<=8;k++){
            float x=302.f*k;
            box({x,441,-1922},{32,694,32},3,oak);
        }
        frame({896,1475,-1943},552,693,POSTCARD,walnut);
        for(float x:{-959.f,-269.f})box({x,1023,-1854},{59,2022,28},3,oak);
        for(float y:{331.f,754.f,1325.f,1947.f})box({-614,y,-1854},{638,39,28},3,oak);
        stud({-614,1490,-1853},15,17,brass);
        stud({-614,1490,-1837},8,4,carbon);
        box({-614,1684,-1852},{168,75,9},4,brass);
        card({-614,1684,-1846},151,61,ADDRESS);
    }
    void bedroom(){
        // Three little hand-cut letters pinned to the oak plaque.
        // The cord comes off the same brass hook as the star garland.
        Scope door(g,Frame{{119,1226,-2654}});
        auto gold=Paint(0xf4c24a,GLAZE,.43f);
        auto coral=Paint(0xec705c,GLAZE,.414f);
        auto mint=Paint(0x92d6be,GLAZE,.413f);
        stud({0,128,-5},6,14,brass);
        g.rod({-124,53,-5},{0,128,4},2.72f,linen,9);
        g.rod({124,53,-5},{0,128,4},2.72f,linen,9);
        box({0,0,-7},{327,112,12},7,honey,2);
        for(float side:{-1.f,1.f}){
            for(float y:{-39.f,39.f})stud({147*side,y,-1},3,2,brass);
            Scope star(g,Frame{{125*side,7,0}});
            for(int k=0;k<5;k++){
                float t=tau*k/5;
                V d={sinf(t),cosf(t),0};
                g.curve({Q{0,0,3,8},four(d*7+3*Z,5),four(d*18+3*Z,1)},gold,8,8,Z,.5f);
            }
        }
        for(float x:{-68.f,68.f}){
            Scope letter(g,Frame{{x,-3,5}}.turn(Z,x>0?.06f:-.072f));
            auto colour=x>0?gold:coral;
            g.curve({Q{-23,-30,0,6},Q{-19,-17,0,7},Q{0,31,0,8},Q{6,16,0,7},Q{22,-31,0,6}},colour,31,10,Z,.78f);
            g.rod({-16,-11,0},{15,-11,0},6,colour,12);
        }
        g.curve({Q{-18,-32,5,7},Q{-18,1,5,7},Q{-18,31,5,7},Q{5,29,5,7},
                 Q{20,18,5,7},Q{23,1,5,7},Q{18,-16,5,7},Q{4,-28,5,7},Q{-17,-32,5,7}},mint,51,11,Z,.79f);
    }
    void family(){
        // A second row of hooks for Ada. The marks on the doorjamb are
        // her heights. Her childhood sketch hangs in the hall below the
        // little pool of light on the bedroom side.
        for(int i=0;i<8;i++){
            float h=676+68.f*i+9*cosf(i*3.f);
            box({471,h,34},{37.f+9*cosf(i),2,2},0,walnut);
        }
        box({-646,244,-1374},{41,454,2664},3,enamel);
        box({-621,469,-1374},{37,26,2664},3,oak);
        box({692,244,-1374},{41,454,2664},3,enamel);
        box({668,469,-1374},{37,26,2664},3,oak);
        box({0,2541,-1222},{1420,87,2857},0,trim);
        for(int i=0;i<4;i++){
            float z=-370.f-522*i;
            Scope s(g,Frame{{687,0,z}}.turn(Y,-pi*.5f));
            frame({0,1403,13},328,385,i==0?PHOTO:i==1?CRAYON:i==2?SIBLINGS:SKETCH,i%2?honey:walnut);
        }
        // A shallow pine bookcase. Its back is fixed to the hall wall
        // and the aisle is clear for Ada to walk into the kitchen.
        {
            Scope shelf(g,Frame{{-646,0,-792}}.turn(Y,pi*.5f));
            box({0,556,19},{862,1080,29},4,oak);
            for(float x:{-421.f,421.f})box({x,539,108},{28,1067,226},4,honey);
            for(int i=0;i<4;i++){
                float h=95+318.f*i;
                box({0,h,129},{881,29,234},4,honey);
                if(i<3)books({-390,h+16,123},18,5723+i*3);
            }
            plant({259,1064,148},.86,1);
            frame({-101,1216,111},266,302,YEARBOOK,walnut);
        }
        light({-402,1534,-2733},2.71f);
        frame({-419,1172,-2721},307,378,CRAYON,honey);
        for(float x:{-241.f,506.f})box({x,1002,-2658},{51,1951,31},5,enamel);
        for(float y:{215.f,829.f,1815.f})box({135,y,-2658},{702,52,31},5,enamel);
        // Constellations on the bedroom door.
        for(int i=0;i<8;i++){
            float x=65+239*cosf(i*2.31f),y=1544+149*sinf(i*6.9f);
            stud({x,y,-2656},i%3==0?9:5,3,trim,7);
            if(i%3==0)for(int k=0;k<4;k++){
                float a=pi*.5f*k;
                V d={sinf(a),cosf(a),0},p={x,y,-2653};
                g.curve({four(p,7),four(p+d*10,3),four(p+d*(k%2?17.f:24.f),.87f)},trim,7,6,Z,.49f);
            }
        }
        box({67,104,-2661},{675,6,7},0,Paint(0xffca71,LAMP,1.3));
        light({-671,1575,0},2.98f);
        // The sill beneath the travel print.
        books({749,468,91},7);
        for(float x:{817.f,1411.f}){
            g.rod({x,428,116},{x,303,14},13,brass,7);
            box({x,356,7},{29,152,19},3,brass);
        }
    }
    void lounge(){
        // Reverse angles on the two siblings occasionally look down
        // the long wall of the flat. Give the back room its own light.
        Scope wall(g,Frame{{0,0,4685}}.turn(Y,pi));
        box({0,448,0},{4721,899,96},6,Paint(0x526768,WALL));
        box({0,887,57},{4701,65,29},7,oak);
        for(float s:{-1.f,1.f}){
            frame({s*672,1544,44},850,1035,s>0?LANDSCAPE:POSTCARD,walnut);
            if(s>0)light({s*1412,1326,19},1.98f);
        }
    }
    void hooks(){
        clock({1123,2089,0});
        {
            Scope opal(g,Frame{{531,1854,0}});
            stud({},79,22,walnut,27);
            stud({0,0,18},68,34,brass,34);
            g.curve({Q{0,0,33,12},Q{0,0,89,12},Q{0,38,127,11},
                     Q{0,107,130,13}},brass,16,10,X);
            cylinder({0,69,133},56,34,brass,29,5);
            band({0,101,133},57,4,brass);
            g.oval({0,165,133},{97,90,97},Paint(0xffd29a,LAMP,5.79f),40,21);
        }
        frame({1979,1486,40},434,542,SIBLINGS,honey);
        frame({2361,1301,34},248,327,CRAYON,walnut);
        // Canvas bag on the bench with two sewn handles and a folded
        // newspaper. The umbrella leans against the other end.
        {
            Scope bag(g,Frame{{1613,472,213}}.turn(Y,-.21f));
            g.patch(40,13,[&](float u,float v){
                float a=u*tau;
                float fold=1+.029f*sinf(7*a+v*2)+.016f*sinf(9*a-3*v);
                V p={157*sinf(a)*fold,331*v+7*sinf(a*7)*v,71*cosf(a)*fold};
                return Vertex(p,linen,four(p));
            },true);
            for(float s:{-1.f,1.f}){
                float z=57*s;
                g.curve({Q{-86,319,z,7},Q{-75,427,z,7},Q{0,451,z+45*s,7},
                         Q{78,426,z,7},Q{86,319,z,7}},ochre,25,7,X,.4f);
            }
            Scope q(g,Frame{{33,167,24}}.turn(Z,.211f));
            box({0,42,0},{153,339,22},4,linen);
            card({0,42,12},149,331,POSTCARD);
        }
        {
            Scope vase(g,Frame{{1948,7,199}});
            spin({},{{0,0},{95,0},{132,382},{132,405},{121,406},{87,14},{0,12}},sage);
            for(float y:{51.f,388.f})band({0,y,0},y<82?101:133,4,brass);
            for(float s:{-1.f,1.f}){
                Scope umbrella(g,Frame{{0,35,0}}.turn(Z,.226f*s));
                g.rod({0,0,0},{0,743,0},7,carbon,8);
                float y=804+59*s;
                spin({},{{0,62},{74,581},{40,627},{7,639}},s<0?carbon:coral,13);
                band({0,468,0},59,9,walnut);
                g.curve({Q{0,693,0,15},Q{0,y,0,15},Q{55*s,y+33,0,15},
                         Q{94*s,y,0,15},Q{94*s,y-55,0,15}},honey,18,9,Z);
            }
        }
    }
};
} // namespace jf
