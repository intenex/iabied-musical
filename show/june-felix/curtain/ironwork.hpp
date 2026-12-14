#pragma once
#include "edit.hpp"
#include "../craft.hpp"

namespace jf::curtain {
struct Ironwork : Craft {
    using Craft::Craft;
    Paint lead{0x434951,STEEL,.67f},dull{0x3c3b36,STEEL,.58f},
          stove{0x273233,STEEL,.48f},olive{0x4a675d,STEEL,.63f},
          rust{0x9b522f,MATTE,.811f},lime{0xdcbfa1,WALL,.78f},
          seam{0x494443,MATTE,.85f},wire{0x283236,STEEL,.68f};
    void drain(float x,int sign){
        Scope stack(g,Frame{{x,0,front}}.turn(Y,pi));
        float s=sign;
        V start={0,-6221,193};
        cylinder(start,57,18556,olive,18,1.75f);
        for(int f=-2;f<=3;f++){
            float y=f*3200.f;
            cylinder({0,y+529,193},68,143,dull,15,1.64f);
            for(float h:{495.f,664.f,1384.f,2531.f}){
                Paint m=h==495||h==664?olive:stove;
                cylinder({0,y+h,193},69,44,m,14,1.34f);
                band({0,y+h+46,193},66,5,lead,14,5);
                if(h<1000)continue;
                box({0,y+h+22,97},{51,31,177},4,stove);
                box({0,y+h+22,16},{158,92,36},3,dull);
                for(float d:{1.f,-1.f}){
                    box({d*73,y+h+22,198},{38,37,30},4,dull);
                    stud({d*79,y+h+22,213},11,13,rust,6);
                }
            }
        }
        spin({0,12281,193},{{0,0},{56,0},{68,13},{69,63},{133,212},{144,222},
                             {144,334},{164,342},{164,371},{149,371},{128,361}},olive,21);
        for(float h:{12319.f,12496.f,12653.f})
            band({0,h,193},h<12400?69:h<12600?134:159,7,dull,21,5);
        g.curve({Q{0,-6179,193,55},Q{0,-6321,193,55},Q{0,-6464,332,56},
                 Q{0,-6519,325,56},Q{0,-6617,139,56},Q{0,-6707,-39,57}},olive,18,14,X);
        // Parallel coax with a little slack between its straps.
        for(int j=0;j<2;j++){
            float u=147*s+j*37;
            g.tube(58,6,[&](float v){
                return Q{u+7*sinf(55*v+j),-6582+v*19114,161+23*sinf(31*v+j),8-2.f*j};
            },wire,X);
            for(int k=0;k<10;k++)
                g.rod({u,1760.f*k-5321,16},{u,1760.f*k-5321,173},5,dull,6);
        }
    }
    void star(V p){
        Scope anchor(g,Frame{p}.turn(Y,pi));
        stud({},45,23,dull,14);
        for(int i=0;i<5;i++){
            Scope point(g,Frame{{0,0,18}}.turn(Z,i*tau/5));
            g.patch(2,2,[&](float u,float t){
                float r=(2*u-1)*(39-34*t);
                return Vertex(V{r,17+113*t,(13-9*t)*(1-fabsf(2*u-1))},dull);
            });
        }
        stud({0,0,21},22,23,lead,6);
        stud({0,0,44},11,6,rust,9);
    }
    void stringer(V a,V b,float r,Paint m){
        Frame rail=Frame::look((a+b)*.5f,b-a,Z);
        Scope s(g,rail);
        box({},{r,r*2.3f,len(a-b)+31},5,m);
        for(float d:{1.f,-1.f})
            box({0,r*d,0},{r*1.81f,14,len(a-b)+43},1,m);
    }
    // The landings cantilever off the end bay. Stairs alternate direction
    // so the open well never passes through the window.
    void landing(float y,int flight){
        Scope balcony(g,Frame{{0,y,0}});
        for(float s:{1.f,-1.f}){
            float x=s*1367;
            box({x,-49,564},{77,124,1167},6,dull);
            g.rod({x,-507,0},{x,-102,994},31,dull,8);
            box({x,-412,16},{149,773,59},5,lead);
            for(float h:{-699.f,-106.f})stud({x,h,47},29,25,stove,6);
            for(float z:{76.f,647.f,1107.f}){
                box({x,516,z},{36,1078,36},2,stove);
                g.oval({x,1062,z},vec(32),dull,8,6);
            }
            for(float h:{181.f,902.f,1036.f})
                box({x,h,608},{37,38,1101},2,stove);
            for(int i=0;i<9;i++)
                box({x,491,131.f+117*i},{18,872,18},1,stove);
        }
        for(float z:{119.f,441.f,1099.f}){
            box({0,-79,z},{2773,111,38},3,dull);
            box({0,-132,z},{2781,14,79},2,dull);
        }
        for(int i=0;i<33;i++){
            float x=-1313+i*82.f;
            float d=fabsf(x)>914||flight==0?1021:389;
            box({x,0,77+d*.5f},{39,39,d},0,lead);
        }
        for(int i=0;i<23;i++){
            float x=(i-11)*113.f;
            float r=i%6==5?31:19;
            box({x,536,1104},{r,1072,r},1,stove);
            if(i%2==0){
                for(float h:{264.f,752.f})
                    g.oval({x,h,1104},{22,33,22},lead,6,5);
            }
        }
        for(float h:{103.f,917.f,1033.f})
            box({0,h,1103},{2795,43,51},3,stove);
        g.rod({-1396,1076,1103},{1396,1076,1103},29,dull,10);
        if(!flight)return;
        float d=flight%2?-1:1;
        V base={951*d,-3190,769},end={-951*d,-6,769};
        for(float s:{-1.f,1.f}){
            V offset=Z*(293*s);
            stringer(base+offset,end+offset,43,lead);
            g.rod(base+offset+857*Y,end+offset+857*Y,23,stove,8);
            for(int j=0;j<=6;j++){
                V a=mix(base,end,j/6.f)+offset;
                g.rod(a,a+Y*874,16,stove,6);
            }
        }
        for(int j=1;j<16;j++){
            V p=mix(base,end,j/16.f);
            box(p,{158,29,568},2,dull);
            box(p+X*(62*d)+Y*16,{22,11,572},1,lead);
        }
    }
    void build(){
        drain(-2341,-1);drain(3712,1);
        for(int f=-2;f<=3;f++){
            for(float x:{-5268.f,789.f})
                star({x,f*3200.f+2609,front});
            for(float d:{1.f,-1.f}){
                float x=-750+7247*d;
                for(int i=0;i<8;i++){
                    float w=i%2?426:269;
                    box({-750+d*(7499-w/2),f*3200+208.f+399*i,front-11},{w,387,75},6,
                        lime.tint(.831f+.027f*((i+f+3)%5)));
                }
                box({x,3190+f*3200.f,front-28},{567,181,184},3,lime);
            }
        }
        for(int i=0;i<6;i++){
            Scope end(g,Frame{{-6750,0,front}}.turn(Y,pi));
            landing((i-2)*3200+443,i);
        }
    }
};
} // namespace jf::curtain
