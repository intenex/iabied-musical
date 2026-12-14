#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
// A small river lighter at the upstream shed. The same local cuts
// give the rail, rubbing strip, deck and sides their sheer.
struct Barge : Waterfront {
    using Waterfront::Waterfront;
    static constexpr V berth{-287,tide,-330.46f};
    static constexpr float end=16.184f;
    static Frame frame(float seconds){
        float t=seconds-68;
        V shift={.064f*sinf(t*.917f),.036f*sinf(t*1.632f)+.022f*sinf(t*2.085f),.093f*cosf(t*.81f)};
        return Frame{1000*(berth+shift)}.turn(Z,.0021f*sinf(1.59f*t))
            .turn(X,.0137f*cosf(t*1.77f+.3f)).turn(Y,.005f*sinf(t*.813f));
    }
    Paint boot{0x73241d,MATTE},solid{0x194052,MATTE},pipe{0x253545,STEEL},
        bulwark{0x174855,STEEL},orange{0xef6335,MATTE},foam{0xedd7b1,GLAZE},
        twill{0x8a775b,CLOTH},window{0x466476,GLASS},black{0x1b2028,MATTE};
    static float sheer(float x){
        return 1.278f+.656f*sq(ss(9.221f,end+1,x))+.327f*ss(-10.48f,-end,x);
    }
    static float cut(float x){
        return 3.76f-3.686f*sq(ramp(9.3f,end,x))-2.26f*sq(ramp(-12.41f,-end,x));
    }
    void cradle(){
        for(float side:{-1.f,1.f}){
            auto run=[&](float a,float b,Paint m){
                g.patch(56,1,[&](float u,float v){
                    float x=end*(2*u-1);
                    float h=mix(a,b,v);
                    float y=h+ss(.113f,1.27f,h)*(sheer(x)-1.278f);
                    float inward=1-.09f*sq(ss(.36f,-1.421f,h));
                    return Vertex(V{x,y,side*cut(x)*inward},m);
                },false,side);
            };
            run(-1.79f,.436f,boot);
            run(.436f,1.278f,solid);
            run(1.278f,1.713f,bulwark);
            for(float y:{-.261f,.427f})g.tube(64,6,[&](float t){
                float x=(2*t-1)*end;
                return four(V{x,sheer(x)+y,side*cut(x)},y<0?.121f:.092f);
            },y<0?pipe:foam);
            for(int i=-5;i<=5;i++){
                float x=2.635f*i;
                V p={x,sheer(x)-.465f,side*(cut(x)+.189f)};
                Scope rope(g,Frame{p}.turn(X,pi*.5f));
                band({},.451f,.173f,black,12,6);
                for(float d:{-1.f,1.f})
                    g.rod({d*.312f,0,-.359f},{d*.107f,-.187f*side,-.991f},.041f,twill,5);
            }
            float x=end*side;
            box({x,.16f,0},{.067f,3.612f,2*cut(x)},0,solid);
        }
        g.patch(56,1,[&](float u,float v){
            float x=(2*u-1)*end;
            return Vertex(V{x,sheer(x),cut(x)*(1-2*v)},walnut,{},Y);
        });
        // Lapped canvas hatch covers over three holds.
        for(int i=0;i<3;i++){
            V p={-4.029f+6.21f*i,1.542f,0};
            box(p,{6.12f,.764f,5.724f},0,rust);
            box(p+Y*.482f,{6.174f,.194f,5.847f},.039f,jade);
            auto cover=[&](float u,float v){
                float bow=.496f*sinf(v*pi);
                return p+V{(u-.5f)*6.067f,.573f+bow+.036f*sinf(u*35.f),5.754f*(v-.5f)};
            };
            g.patch(22,6,[&](float u,float v){return Vertex(cover(u,v),twill.tint(.96f+.082f*i));},false,-1);
            for(float u:{0.f,.188f,.417f,.583f,.812f,1.f}){
                g.tube(8,5,[&](float t){return four(cover(u,t)+Y*.017f,.057f);},pipe);
                if(u==0||u==1)
                    g.patch(8,1,[&](float s,float v){
                        V q=cover(u,s);
                        q.y=mix(p.y+.49f,q.y,v);
                        return Vertex(q,twill,{},u==0?-X:X);
                    });
            }
        }
    }
    void cabin(){
        V house={-10.943f,2.554f,0};
        box(house,{5.07f,2.489f,5.806f},.127f,foam);
        box(house+Y*.773f,{5.4f,.469f,6.116f},0,orange);
        box(house+Y*1.273f,{5.273f,.219f,6.142f},0,pipe);
        box(house+Y*1.446f,{4.231f,1.337f,4.324f},0,foam);
        box(house+Y*2.679f,{4.469f,1.281f,4.629f},.072f,window);
        box(house+Y*3.34f,{5.047f,.247f,5.013f},.086f,foam);
        for(int j=0;j<4;j++){
            Scope turn(g,Frame{house}.turn(Y,j*.5f*pi));
            float a=j%2?2.253f:2.355f;
            for(int i=-2;i<=2;i++)box({i*(j%2?1.131f:1.106f),2.638f,a},{.106f,1.306f,.163f},0,ivory);
            for(int i=0;i<4;i++){
                V pane={(i-1.5f)*1.093f,-.019f,(j%2?2.561f:2.922f)};
                stud(pane,.371f,.137f,pipe,10);
                stud(pane+Z*.126f,.282f,.064f,window,10);
            }
        }
        for(float s:{-1.f,1.f}){
            V p=house+V{1.339f,1.06f,s*2.636f};
            cylinder(p,.342f,2.757f,pipe,9,.073f);
            cylinder(p+Y*1.802f,.367f,.83f,orange,9,.011f);
            band(p+Y*2.792f,.315f,.057f,wire,10,5);
            g.oval(house+V{-1.472f,3.564f,s*1.89f},vec(.173f),lamp,8,5);
        }
        V mast=house+Y*3.389f;
        g.rod(mast,mast+Y*3.314f,.092f,ivory,7);
        g.rod(mast+V{0,2.43f,1.29f},mast+V{0,2.43f,-1.29f},.072f,alloy,6);
        g.oval(mast+Y*3.374f,vec(.133f),lamp,7,5);
        cylinder({13.731f,1.697f,0},.582f,.776f,pipe,14,.049f);
        for(int i=0;i<4;i++)band({13.73f,1.75f+.159f*i,0},.609f,.081f,twill,18,5);
    }
    static V post(float side){return berth+V{side<0?-22.057f:23.617f,quay-tide+.593f,-6.31f};}
    void bollards(){
        for(float side:{-1.f,1.f}){
            V p=post(side);
            cylinder(p-Y*.61f,.236f,.698f,pipe,10,.032f);
            cylinder(p+Y*.036f,.334f,.119f,bronze,10,.026f);
            for(float y:{-.266f,-.159f,-.052f})band(p+Y*y,.242f,.054f,twill,16,5);
        }
    }
    void moor(){
        for(float s:{-1.f,1.f}){
            float x=s<0?-14.41f:13.716f;
            V a={x,sheer(x)+.743f,-1.755f},b=post(s)-berth;
            cylinder(a-Y*.79f,.169f,.846f,wire,10,.019f);
            cylinder(a+Y*.031f,.243f,.086f,ivory,10,.017f);
            for(float y:{-.219f,-.124f,-.029f})band(a+Y*y,.187f,.041f,twill,12,4);
            // The eye is rigid on the quay. Blend the weight along
            // the line to absorb heave without moving either cleat.
            auto start=g.v.size();
            g.tube(48,5,[&](float t){
                return four(mix(a,b,t)-Y*(.201f*4*t*(1-t)),.056f);
            },twill);
            for(auto i=start;i<g.v.size();++i){
                Vertex& v=g.v[i];
                v.c.w=-27;v.uv=four(v.p.xyz+1000*berth,v.uv.y);
            }
        }
    }
    void build(){cradle();cabin();moor();}
};
} // namespace jf::curtain
