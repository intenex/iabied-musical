#pragma once
#include "edit.hpp"
#include "../craft.hpp"

namespace jf::curtain {
// Give each room a separate lining, blind or fabric, colour temperature
// and use. The bays on either side of the kitchen are shallow because
// of the two hallways. All other rooms have depth behind the glazing.
struct Bay : Craft {
    using Craft::Craft;
    Paint brasswork{0xb78352,BRASS,.478f},tarnish{0x806041,BRASS,.62f},
          trim{0xc7b08b,WALL,.811f},bone{0xf5d7a7,CLOTH,.725f},
          ironwork{0x283337,STEEL,.542f},venetian{0xcdab85,WOOD,.71f},
          plaster{0x937459,VELVET,.852f},brindle{0x68685d,CLOTH,.88f};

    void drape(float s,float width,float phase,float tie,Paint m,bool shallow){
        auto point=[&](float u,float v){
            float f=u*roundf(width/68)*tau+phase+.91f*v+.49f*sinf(2.17f*u+3.1f*v);
            float lift=bell((v-.389f)/.251f);
            float spread=width*(1.104f-.113f*v-tie*lift);
            float x=888-u*spread+6*cosf(f);
            float ripple=.86f*sinf(f)+.14f*sinf(2*f+1.84f);
            float y=901+1411*v+(1-v)*(11*ripple-14*sinf(4*u+phase));
            float z=(shallow?189:368)+(shallow?14:49)*(ripple+.24f*sinf(pi*v)+.12f*u);
            return V{s*x,y,z};
        };
        int n=int(width*.148f)+18;
        g.patch(n,13,[&](float u,float v){
            float rib=.5f+.5f*cosf(floorf(width/29)*tau*u);
            float selvedge=ss(.93,1,u)+ss(.09,0,v);
            return Vertex(point(u,v),m.tint(.884f+.099f*rib+.141f*selvedge),Q{u*width,v*1400,0,0});
        },false,s);
        g.tube(19,5,[&](float v){return four(point(1,v)-Z*1.4f,3);},m.tint(1.23f),X);
        if(tie<.2f)return;
        for(int d=-1;d<=1;d++)
            g.tube(13,6,[&](float u){
                V at=point(u,.379f);
                at.z=(shallow?161:286)-18*sinf(pi*u);
                at.y+=u*u*49+5*d;
                return four(at,4);
            },brasswork,Y);
    }
    void blind(int rows,float seed,float angle,Paint m,bool shallow){
        float dz=shallow?184.f:268.f;
        float len=rows*41.f;
        float skew=seed*9;
        for(int j=0;j<rows;j++){
            float h=2232-j*41.f;
            g.patch(7,3,[&](float u,float v){
                float l=(v-.5f)*49;
                float sag=6*sinf(pi*u)+1.5f*sinf(12.566f*u);
                float arch=3.1f*sinf(v*pi);
                V p={(u-.5f)*1743,h+skew*u-sag-l*sinf(angle)+arch,dz+l*cosf(angle)};
                return Vertex(p,m.tint(.82f+.158f*v+.137f*sinf(j*.368f)),four(p));
            });
        }
        box({0,2241-len,dz},{1758,38,53},4,m.tint(.73f));
        for(float s:{-1.f,1.f}){
            box({s*581,2264-len*.5f,dz-18},{27,len+38,6},1,brindle);
            g.rod({s*581,2270,dz+22},{s*581,2224-len,dz+22},2,linen,4);
        }
        g.rod({721,2272,dz-14},{691,1913-len*.64f,dz-14},4,venetian,5);
        g.oval({691,1902-len*.64f,dz-14},{14,33,14},oak,8,6);
    }
    void shade(float y,float dz,Paint m){
        box({0,1170+y*.5f,dz},{1741,2336-y,14},3,m);
        box({0,y,dz-6},{1748,27,28},3,m.tint(.818f));
        g.rod({17,y,dz},{17,y-149,dz},4,linen,6);
        g.oval({17,y-154,dz},{13,25,12},oak,9,6);
    }
    void lamp(V at){
        Scope s(g,Frame{at});
        g.rod({0,-574,0},{0,132,0},11,brasswork,9);
        g.oval({0,-61,0},{64,79,64},oak,15,8);
        g.patch(48,4,[&](float u,float v){
            float a=u*tau;
            float f=cosf(24*a);
            float radius=188-64*v+5*f;
            float gain=.692f+.19f*sinf(v*pi)+.064f*f;
            return Vertex(V{radius*sinf(a),v*242,radius*cosf(a)},
                          Paint(0xffbd6d,LAMP).tint(gain));
        },true);
        band({0,0,0},191,6,brasswork,18,5);
        band({0,244,0},126,4,brasswork,18,5);
        g.oval({0,253,0},vec(19),brasswork,8,6);
    }
    void cabinet(float x,float z,Dice& d){
        Scope casework(g,Frame{{x,0,z}});
        box({0,1256,0},{943,1462,226},3,walnut);
        for(int k=0;k<4;k++){
            float h=774+317*k;
            box({0,h,-178},{987,41,285},2,oak);
            box({0,h-19,-310},{963,48,37},2,honey);
            float last=-423;
            for(int j=0;j<11&&last<317;j++){
                float height=d.range(146,273),w=d.range(37,96);
                Paint dye=d()<.34f?brindle:d()<.43f?crock:linen;
                box({last+w*.5f,h+21+height*.5f,-208},{w,height,186},0,dye.tint(d.range(.46f,.93f)));
                last+=w+4;
            }
        }
        box({0,1996,-98},{1001,52,446},5,honey);
    }
    void contents(int floor,int col,int seed){
        Dice d{uint32_t(seed*43523)};
        bool shallow=!floor&&abs(col)==1;
        float depth=shallow?219:1617+d()*882;
        bool lit=!shallow&&(seed%6==3||seed%4==0);
        Paint lining=d()<.5f?Paint(0x435057,VELVET):plaster.tint(d.range(.53f,.909f));
        box({0,1608,depth},{2216,2281,26},0,lining);
        if(!shallow){
            for(float s:{1.f,-1.f}){
                box({s*1089,1568,depth*.5f+38},{78,2188,depth-38},0,lining.tint(.814f));
                box({0,1612+s*1086,depth*.5f+76},{2184,89,depth-128},0,lining.tint(1.25f));
            }
            if(seed%3!=2)cabinet(d.sym()*530,depth-168,d);
            if(lit){
                float x=(seed%2?-1.f:1.f)*d.range(176,531);
                box({x,873,depth*.531f},{612,361,546},5,walnut);
                box({x,1051,depth*.531f},{679,32,576},3,honey);
                lamp({x,1471+d.range(-71,271),depth*.54f});
            }else if(seed%3==2){
                // A small print lit by the light coming in over the blind.
                Scope frame(g,Frame{{117,1482,depth-66}}.turn(Y,pi));
                box({},{919,804,53},3,oak);
                box({0,0,28},{849,732,16},2,linen);
                card({0,0,38},707,546,LANDSCAPE);
            }
        }
        constexpr unsigned dyes[]={0x9e6844,0xd2b286,0x46716e,0x89544b,0xb9b299,0x4c566e,0xc4a079};
        Paint cloth(dyes[seed%7],CLOTH);
        if(shallow&&col==1)blind(21,.83f,.99f,venetian.tint(.781f),true);
        else if(shallow&&col==-1){
            drape(1,670,1.3f,.47f,cloth,true);drape(-1,731,.65f,.531f,cloth,true);
        }else{
            int kind=seed%5;
            if(kind==2||kind==4||kind==0){
                float width=d.range(251,746),tie=d.range(.139f,.474f);
                drape(1,width,d.range(0,3),tie,cloth,false);
                drape(-1,width*d.range(.611f,1.129f),d.range(0,3),tie,cloth,false);
            }
            if(kind==1||kind==3||kind==4)
                blind(8+int(d()*21),d.sym(),d.range(.114f,1.208f),seed%3?venetian:oak,false);
            if(kind==0||kind==2)
                shade(d.range(1474,2201),223,seed%2?bone:brindle);
        }
        box({0,925,119},{1813,32,198},3,oak);
        box({0,2276,138},{1813,78,178},4,oak);
        if(!shallow&&seed%3==0){
            for(int j=0;j<4;j++){
                float x=d.range(-573,573);
                cylinder({x,941,132},56,109,seed%2?sage:crock,11);
                for(int n=0;n<8;n++){
                    V tip={x+d.sym()*81,d.range(1124,1376),132+36*d.sym()};
                    g.rod({x,1043,132},tip,4,green(),5);
                    Scope frond(g,Frame{tip}.turn(Z,d.sym()*.487f));
                    g.oval({},{26,53,16},green(),8,5);
                }
            }
        }
    }
    Paint green()const{return Paint(0x69814a,LEAF,.65f);}
    void build(int floor,int col,int seed){
        size_t first=g.v.size();
        contents(floor,col,seed);
        for(size_t i=first;i<g.v.size();i++)g.v[i].p.w+=32;
        for(float x:{-866.f,-293.f,293.f,866.f}){
            box({x,1600,34},{50,1394,80},4,ironwork);
            box({x,1602,-11},{31,1394,22},3,ironwork.tint(1.263f));
        }
        for(float y:{939.f,1809.f,2273.f}){
            box({0,y,32},{1765,47,86},3,ironwork);
            box({0,y,-8},{1758,32,26},3,ironwork.tint(1.181f));
        }
        for(int i=-1;i<=1;i++){
            float x=581.f*i;
            for(float s:{-1.f,1.f})
                box({x+s*263,1370,64},{14,817,28},2,ironwork.tint(.84f));
            box({x,1767,71},{538,27,42},2,ironwork);
            box({x,965,56},{538,22,53},3,ironwork);
            box({x,1757,41},{63,22,14},3,tarnish);
        }
    }
};
} // namespace jf::curtain
