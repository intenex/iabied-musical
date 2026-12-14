#pragma once
#include "suspension.hpp"
#include "roofs.hpp"
#include "wharves.hpp"
#include "barge.hpp"
#include "embankment.hpp"
#include "skyline.hpp"

namespace jf::curtain {
struct Coast : Waterfront {
    using Waterfront::Waterfront;
    // One continuous facade per setback. The address and two floating
    // coordinates travel with the wall, including on the corner returns.
    void shell(float base,float h,float w,float d,Paint body,float key,int style){
        bool glass=style>=2;
        Paint skin(body.c,glass?DISPLAY:NEIGHBOUR,body.rough);
        int ny=std::max(1,int(roundf(h/(glass?3.89f:3.21f))));
        for(int i=0;i<4;++i){
            Scope facing(g,Frame{}.turn(Y,i*pi*.5f));
            float span=(i%2)?d:w,set=(i%2)?w:d;
            int nx=std::max(1,int(roundf(span/(glass?1.68f:2.72f))));
            g.patch(1,1,[&](float u,float v){
                return Vertex(V{(u-.5f)*span,base+v*h,set*.5f},skin,
                    Q{u*nx,v*ny,key+37*i,float(style)},Z);
            });
        }
        box({0,base+h+.067f,0},{w+.61f,.233f,d+.61f},0,concrete);
        box({0,base+h+.188f,0},{w-.58f,.1f,d-.58f},0,paving);
        if(!glass){
            box({0,base+h-.27f,0},{w+.38f,.471f,d+.38f},0,body);
            box({0,base+h-.51f,0},{w+.512f,.128f,d+.512f},0,concrete);
        }
    }
    void summit(float y,float w,float d,float h,int style,Dice& r){
        Scope place(g,Frame{{0,y,0}});
        if(style==1){
            float rise=std::min(h*.28f,std::min(w,d)*1.147f);
            box({0,rise*.167f,0},{w*.54f,rise*.334f,d*.54f},0,concrete);
            box({0,rise*.314f,0},{w*.59f,.66f,d*.59f},0,coping);
            // Ribbed metal lantern and a stepped lightning conductor.
            spin({},{{.293f*w,rise*.33f},{.267f*w,rise*.51f},{w*.193f,rise*.636f},
                 {w*.123f,rise*.81f},{.63f,rise*1.06f}},patina,16);
            for(int i=0;i<8;i++){
                Scope rib(g,Frame{}.turn(Y,tau*i/8));
                g.rod({0,rise*.345f,.294f*w},{0,rise*.552f,.267f*w},.202f,bronze,5);
                g.rod({0,rise*.552f,.267f*w},{0,rise*1.06f,.64f},.194f,bronze,5);
            }
            cylinder({0,rise*.98f,0},.564f,rise*.254f,bronze,10);
            cylinder({0,rise*1.17f,0},.21f,rise*.527f,alloy,7);
            g.oval({0,rise*1.7f,0},vec(.316f),lamp,6,4);
        }else if(style==2){
            float m=std::min(w,d);
            box({0,.123f*m,0},{w*.66f,m*.245f,d*.63f},0,basalt);
            for(float s:{-1.f,1.f}){
                float a=m*r.range(.43f,1.11f),x=s*w*.287f;
                g.rod({x,m*.214f,0},{x,a,0},.197f,wire,6);
                g.oval({x,a,0},vec(.34f),lamp,6,4);
            }
        }else{
            float k=std::min(w,d)/17;
            box({w*.113f,k*1.31f,0},{w*.251f,k*2.41f,d*.37f},0,concrete);
            box({w*.113f,k*2.54f,0},{w*.268f,k*.196f,d*.39f},0,wire);
            if(r()<.32f){
                float x=-w*.256f,z=-d*.21f;
                Scope tower(g,Frame{{x,0,z},X*k,Y*k,Z*k});
                for(float s:{-1.f,1.f})for(float t:{-1.f,1.f})
                    g.rod({s*1.29f,0,t*1.29f},{s*1.22f,2.49f,t*1.22f},.106f,wire,5);
                cylinder({0,2.26f,0},1.86f,3.775f,walnut,14,.06f);
                spin({},{{1.99f,6.021f},{1.95f,6.13f},{0,7.128f}},patina,14);
                for(int i=0;i<4;++i)band({0,2.55f+1.05f*i,0},1.873f,.078f,wire,12,4);
            }
        }
    }
    // Retain the actual mesh ranges for the skyline projection test
    // and the outliner in the editable set.
    struct Range {size_t first=0,end=0;};
    Range riverside{},terraces{},span{};
    enum Frontage {Block,Landmark,Reserved};
    void tower(float x,float z,float w,float d,float h,float angle,int style,Dice& r,
               bool close=true,Frontage parcelType=Block){
        static constexpr unsigned cladding[]={0xb88768,0x99755f,0x6f7980,0xbfaba1,0xb85c4b,0xc9b792,0x8c675e};
        static constexpr unsigned glass[]={0x506778,0x697778,0x728997,0x8d8582,0x536676,0x548385};
        Scope parcel(g,Frame{{x,quay,z}}.turn(Y,angle));
        float key=r.range(37,2398);
        Paint face(style<2?cladding[int(r()*7)%7]:glass[int(r()*6)%6],MATTE,.5f);
        face=face.tint(r.range(.77f,1.17f));
        // The covered approaches have their own right of way. Keep
        // the addresses on the rest of this block deterministic.
        V local=Suspension::axis().local({x,0,z});
        float radius=.5f*sqrtf(w*w+d*d);
        if(parcelType==Reserved||(fabsf(local.z)<8.43f+radius&&fabsf(local.x)>177-radius&&
           fabsf(local.x)<Suspension::abutment+24+radius)){
            if(style==2||(close&&style!=1))r();
            if(style==2)r();
            return;
        }
        bool landmark=parcelType==Landmark;
        bool detail=landmark||(x> -723&&x<296&&z<= -410&&
                   (z>= -505||(h>77&&z>= -723)));
        float bottom=0;
        int pieces=style==1?3:style==3?2:1;
        for(int k=0;k<pieces;k++){
            float section=k==pieces-1?h-bottom:(k?.191f:style==1?.647f:.787f)*h;
            shell(bottom,section,w,d,face,key+31*k,style);
            if(detail)Skyline(g).facework(bottom,section,w,d,face,style,key,k,landmark);
            // Tapering pilasters make the older skyline read in relief.
            if(style==1)for(float s:{-1.f,1.f})for(float t:{-1.f,1.f}){
                float rib=std::min(3.f,w*.082f);
                box({s*w*.473f,bottom+section*.5f,t*d*.473f},{rib,section+.37f,rib},0,face.tint(.926f));
            }
            bottom+=section;
            if(k+1<pieces){
                w*=style==1?.772f:.812f;
                d*=style==1?.79f:.818f;
            }
        }
        if(z> -90&&x> -191&&x<103&&style==0){
            // Reserve the existing skyline's random draw. Each nearer
            // building has a separate stream for its own roof fittings.
            r();
            Roof(g).compose(x,z,h,w,d,face);
        }else if(close||style==1||style==2){
            summit(h,w,d,h,style,r);
            if(detail)Skyline(g).mechanical(h,w,d,style,key,landmark);
        }
    }
    void banks(){
        Dice r{38016};
        // Near bank, breakwater and waterfront road. The cast's block
        // occupies x=-36...31, and extends back past z=-26.
        box({0,quay-5.101f,0},{3400,10,185},0,concrete);
        box({0,quay-4.67f,-87},{3400,9.378f,9.64f},0,paving);
        box({0,quay-.19f,-91.94f},{3400,.987f,1.49f},0,concrete);
        box({0,quay-5.38f,-1120},{3700,10.76f,1458},0,concrete);
        box({0,quay-.31f,-391.63f},{3700,1.21f,1.39f},0,coping);
        for(int row=0;row<2;row++)for(int i=-25;i<=17;i++){
            float x=(i+.5f)*16.72f;
            if((x< -176&&row==1)||x< -297||x>215||fabsf(x)<44)continue;
            float h=r.range(9.4f,21.07f);
            tower(x,row?4.1f:-17.58f,15.756f,12.632f,h,0,i%7==3?2:0,r);
        }
        // The two flanks of the junction frame the upward crane.
        for(int row=0;row<2;row++)for(int i=-21;i<=15;i++){
            float x=(i+.5f)*16.93f,z=-42.357f-row*24.381f;
            if(x> -23&&x<12)continue;
            if(row==1&&fabsf(x-102)<18)continue;
            float h=r.range(8.619f,16.59f);
            if(fabsf(x)>61)h+=r.range(0,16.2f);
            tower(x,z,16.76f,r.range(12.843f,16.736f),h,0,0,r);
        }
        // Low stone warehouses and tenements beneath the higher lights.
        for(int j=0;j<16;j++)for(int i=-27;i<=10;i++){
            float x=(i+.5f)*43+5*j,z=-421-j*42.f;
            if(j<2&&fabsf(x+190)<34)continue;
            if(j==4&&((i<=-12&&i>=-15)||(i>=0&&i<=4)))continue;
            if(j%4==3&&r()<.225f)continue;
            float u=x/z;
            float density=.81f*bell((u-.93f)/.334f)+.63f*bell((u+.23f)/.209f);
            float level=r();
            float depth=ss(0,8,j);
            float h=9.7f+(17+47*depth)*level+depth*density*r.range(6,137);
            if(j>=12)h*=.693f;
            int style=h>67?(r()<.22f?1:r()<.64f?2:3):h>37?(r()<.43f?0:3):0;
            tower(x,z,r.range(19.762f,32.f),r.range(19,32.56f),h,r.range(-.213f,.196f),
                  style,r,j<4,j==4&&i==-1?Reserved:Block);
        }
        // Two asymmetric groups of tall buildings framing the long span.
        tower(-529,-589,39,31,138,-.132f,1,r,true,Landmark);
        tower(-573,-589,31,28,133,.141f,3,r,true,Landmark);
        tower(-487,-589,29,29,109,.116f,0,r,true,Landmark);
        riverside.first=g.v.size();
        tower(16,-589,32,30,121,.204f,2,r,true,Landmark);
        riverside.end=g.v.size();
        tower(112,-589,28,28,59,-.064f,1,r,true,Landmark);
        terraces.first=g.v.size();
        tower(191,-589,35,32,114,.079f,3,r,true,Landmark);
        terraces.end=g.v.size();
        for(int j=0;j<6;j++)for(int i=0;i<30;i++){
            float x=-396-55.f*i,z=138-53.f*j;
            if(z< -90)continue;
            float h=r.range(11,118)*(.338f+ss(-289,-780,x));
            tower(x,z,38,37,h,r.range(-.171f,.392f),h<63?0:2,r,false);
        }
    }
    void hills(){
        for(int layer=0;layer<3;layer++){
            Dice r{92861u+53u*layer};
            vector<float> crest;
            float depth=1328+438*layer;
            float old=0;
            for(int i=0;i<=420;i++){
                float a=i*.011f-3.44f;
                old=old*.87f+4.4f*r.sym();
                float roll=.5f+.256f*sinf(a*13+layer)+.193f*sinf(a*35-2.61f*layer)
                           +.087f*sinf(a*67+3.2f*layer);
                crest.push_back(31+layer*53+72*roll+old+5*r.sym());
            }
            g.patch(2071,1,[&](float u,float v){
                float a=4.62f*u-3.44f;
                float y=spline(crest,u)+.662f*sinf(a*279)+.32f*sinf(a*521);
                return Vertex(V{depth*sinf(a),mix(-52.f,y,v),-depth*cosf(a)},
                              Paint(0x837193,VELVET),Q{u,v,float(layer),0},Y);
            });
        }
    }
    void build(){
        Scope survey(g,Frame{{},1000*X,1000*Y,1000*Z});
        banks();Wharves(g).upstream();Barge(g).bollards();Exchange(g).build();
        Embankment(g).path();
        span.first=g.v.size();
        Suspension(g).bridge();
        span.end=g.v.size();
        hills();
    }
};
} // namespace jf::curtain
