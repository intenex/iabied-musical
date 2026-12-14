#pragma once
#include "suspension.hpp"

namespace jf::curtain {
// Local +X points towards the grille. The two wheel axles, rather
// than the body centre, set height and pitch on the arched deck.
struct Traffic : Waterfront {
    using Waterfront::Waterfront;
    enum Car {COUPE,ESTATE,VAN,BUS};
    struct Journey {float at;Car type;unsigned dye;};
    static constexpr Journey fleet[]={
        {-493,COUPE,0x42605a},{-416,ESTATE,0xc55230},{-347,COUPE,0x50828c},
        {-313,VAN,0xb9bfaa},{-247,ESTATE,0x81332f},{-161,BUS,0xc34423},
        {-118,COUPE,0xe99932},{-45,VAN,0xb5c2b9},{11,ESTATE,0x659e95},
        {86,COUPE,0x294259},{113,COUPE,0xb74731},{186,VAN,0x8c9a63},
        {253,COUPE,0x49845d},{328,ESTATE,0xc35436},{413,COUPE,0xad997e},
        {493,COUPE,0x6b7c61}
    };
    static constexpr int lanes=2,vehicles=int(std::size(fleet)),count=vehicles*lanes;
    static constexpr float halfLane=2.108f;
    static Journey trip(int i){
        Journey info=fleet[i%vehicles];
        if(i>=vehicles){
            // Give oncoming traffic its own cadence and assortment.
            Journey next=fleet[(i+9)%vehicles];
            info.type=next.type;info.dye=next.dye;
            info.at+=13.8f+8.3f*sinf(1.783f*i);
        }
        return info;
    }
    static float axle(Car k){return k==BUS?3.203f:k==VAN?1.692f:1.362f;}
    static float along(int i,float t){
        Journey q=trip(i);
        return q.at+(t-85.14f)*(i<vehicles?11.63f:-9.34f);
    }
    static float track(Car k){return k==BUS?2.106f:k==VAN?1.83f:1.516f;}
    static float radius(Car k){return k==BUS?.471f:k==VAN?.399f:.347f;}
    static constexpr float garage=Suspension::abutment+14.39f;
    static Frame frame(int i,float t){
        float s=along(i,t),a=axle(trip(i).type);
        if(fabsf(s)>garage)return Frame{{0,-47000,0}};
        float sign=i<vehicles?1:-1;
        float grade=0,h=0;
        for(int k=0;k<3;++k){
            float d=a/sqrtf(1+sq(grade));
            float front=Suspension::runningSurface(s+d),back=Suspension::runningSurface(s-d);
            grade=(front-back)/(2*d);
            h=(front+back)*.5f;
        }
        V right=unit(V{1,grade,0});
        Frame local={{s,h,sign*halfLane},sign*right,cross(Z,right),sign*Z};
        Frame f=Suspension::axis()*local;
        f.o*=1000;
        return f;
    }
    Paint glass{0x24404e,GLASS},chrome{0xc9bdad,STEEL},line{0xedddbd,MATTE},
        tyre{0x191821,MATTE},tail{0xc12b14,LAMP},soot{0x282931,MATTE};

    void wheels(Car kind){
        float a=axle(kind),r=radius(kind);
        for(float s:{-1.f,1.f})for(float d:{-1.f,1.f}){
            Scope tire(g,Frame{{s*a,r,d*track(kind)*.5f}}.turn(X,d*pi*.5f));
            spin({},{{0,-.137f},{r,-.13f},{r,.13f},{r*.88f,.163f},{0,.164f}},tyre,12);
            spin({},{{r*.598f,.157f},{r*.591f,.176f},{r*.42f,.203f},{0,.206f}},chrome,9);
        }
    }
    // Glazing retains cabin-space coordinates for the reflected sky,
    // tinted seats and the outline of each passenger behind the pane.
    void pane(V o,V size,Paint p,int seat=-1){
        size_t first=g.v.size();
        box(o,size,0,p);
        for(size_t j=first;j<g.v.size();++j){
            Vertex& v=g.v[j];
            V local=(v.p.xyz*.001f-o)/size;
            v.uv={size.x>size.z?local.x:local.z,local.y,float(seat),0};
        }
    }
    void bus(Paint dye){
        box({0,.812f,0},{10.369f,.918f,2.406f},.173f,dye);
        box({0,2.02f,0},{10.39f,1.6f,2.403f},.127f,line);
        box({0,2.16f,0},{10.488f,1.103f,2.438f},.088f,soot);
        box({0,2.928f,0},{10.326f,.46f,2.394f},.183f,line);
        box({-1.32f,3.226f,0},{3.994f,.229f,1.919f},.067f,alloy);
        for(int i=0;i<2;i++){
            V fan={-2.241f+1.906f*i,3.325f,0};
            cylinder(fan,.736f,.069f,zinc,14,.012f);
            cylinder(fan+Y*.066f,.571f,.028f,wire,14,.007f);
            for(int j=-3;j<=3;j++){
                float z=j*.147f;
                box(fan+V{0,.108f,z},{2*root(.35f-z*z),.026f,.057f},0,alloy);
            }
        }
        Paint amber(0xe7a04e,LAMP);
        // Rear face. Black gasket, windscreen, offside vent, service
        // hatch and three small clearance lamps across the roof.
        pane({-5.243f,2.14f,0},{.036f,.971f,1.987f},glass);
        box({-5.198f,1.453f,0},{.048f,.221f,2.276f},0,line);
        for(int l=0;l<4;l++)box({-5.193f,1.197f-l*.093f,0},{.032f,.058f,1.45f},0,soot);
        box({-5.182f,.66f,0},{.061f,.162f,.454f},0,line);
        for(float k:{-1.f,1.f}){
            box({k*5.196f,.516f,0},{.192f,.137f,2.49f},.032f,chrome);
            for(int j=-1;j<=1;j++)box({k*5.167f,2.921f,j*.877f},{.099f,.077f,.135f},0,k<0?tail:amber);
        }
        for(float s:{-1.f,1.f}){
            for(int j=0;j<9;++j){
                float x=(j-4)*1.114f;
                Paint light=j==6||j==4||j==1?Paint(0xa16b39,GLASS):glass;
                pane({x,2.14f,1.222f*s},{1.012f,.96f,.032f},light,j+int(s+1)*9);
                box({x,2.428f,1.242f*s},{1.04f,.032f,.036f},0,chrome);
            }
            if(s>0)for(float x:{-1.107f,4.384f}){
                box({x,1.441f,1.228f*s},{1.103f,2.134f,.06f},0,wire);
                for(float h:{-.264f,.264f})
                    box({x+h,1.541f,1.269f*s},{.447f,1.761f,.045f},0,glass);
            }
            box({0,1.439f,1.212f*s},{10.22f,.136f,.028f},0,dye.tint(1.237f));
            pane({5.239f,2.14f,.521f*s},{.071f,1.102f,.988f},glass,s<0?4:-1);
            g.rod({4.734f,2.68f,s*1.195f},{5.278f,2.592f,s*1.496f},.033f,wire,5);
            box({5.262f,2.396f,s*1.491f},{.168f,.397f,.269f},.061f,dye);
            box({5.181f,2.396f,s*1.491f},{.028f,.337f,.206f},0,alloy);
            for(int k=-1;k<=1;k++)box({4.78f*k,.639f,s*1.206f},{.141f,.084f,.042f},0,amber);
            box({5.188f,.888f,.941f*s},{.127f,.181f,.297f},0,lamp);
            box({-5.186f,1.055f,1.024f*s},{.124f,.321f,.15f},0,tail);
        }
        box({5.173f,2.849f,0},{.134f,.279f,1.727f},0,soot);
        for(int j=0;j<9;j++){
            if(j==2)continue;
            box({5.236f,2.844f,-.672f+j*.172f},{.026f,.103f,.112f},0,amber);
        }
        wheels(BUS);
    }
    void car(Journey info){
        Paint dye(info.dye,GLAZE);
        if(info.type==BUS){bus(dye);return;}
        bool van=info.type==VAN,wagon=info.type==ESTATE;
        float x=van?2.633f:2.159f,z=van?1.031f:.923f;
        float top=van?2.356f:wagon?1.666f:1.465f;
        box({0,.679f,0},{x*2,.739f,z*2},.197f,dye);
        float left=van?-2.52f:wagon?-2.01f:-1.59f;
        float right=van?1.802f:1.26f;
        float mid=(right+left)*.5f;
        float lean=van?.171f:wagon?.482f:.537f;
        float rake=van?0:wagon?.168f:.461f;
        float width=.885f*z;
        auto shell=[&](float h,float u,float s){
            float b=s*(width-.113f*h);
            return V{mix(left+rake*h,right-lean*h,u),mix(.947f,top,h),b};
        };
        for(float s:{-1.f,1.f}){
            auto strips=[&](float u,float v){
                return Vertex(shell(v,u,s),glass,Q{u-.5f,v-.5f,-1,0});
            };
            g.patch(1,1,strips,false,s);
            g.patch(1,1,[&](float u,float v){
                return Vertex(shell(v,s>0?1:0,u*2-1),glass,Q{u-.5f,v-.5f,-1,0});
            },false,-s);
            for(float pos:{.012f,.485f,.988f})
                g.rod(shell(0,pos,s),shell(1,pos,s),.071f,dye,6);
        }
        box({mid+.5f*(rake-lean),top,0},{right-left-lean-rake+.112f,.146f,2*width-.109f},.069f,dye);
        if(van)box({-1.166f,1.562f,0},{2.924f,1.77f,2*z},.122f,dye);
        for(float s:{-1.f,1.f}){
            box({0,.38f,z*s},{1.977f*x,.111f,.036f},0,wire);
            box({-x*.21f,.884f,s*z},{.217f,.064f,.038f},0,chrome);
            box({x,.821f,z*.678f*s},{.127f,.189f,.316f},0,lamp);
            box({-x,.86f,z*.707f*s},{.111f,.173f,.247f},0,tail);
            box({x*s,.544f,0},{.176f,.132f,z*1.75f},.057f,chrome);
            box({right-.217f,1.107f,s*z*.986f},{.206f,.116f,.392f},.044f,dye);
        }
        if(wagon)for(float s:{-1.f,1.f})box({-.64f,top+.109f,.619f*s},{2.383f,.097f,.086f},0,zinc);
        box({x,.767f,0},{.096f,.224f,.769f},0,soot);
        wheels(info.type);
    }
};
} // namespace jf::curtain
