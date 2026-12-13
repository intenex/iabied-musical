#pragma once
#include "performance.hpp"
#include "camera.hpp"

namespace jf {
inline V horizontal(V v){return unit(v*V{1,0,1});}
inline float eased(float x){x=sat(x);return x*x*x*(10+x*(-15+6*x));}
struct Coverage {
    const Take& take;
    float aspect;
    bool tall;
    explicit Coverage(const Take& t,float ratio):take(t),aspect(ratio),tall(ratio<1){}
    Lens setup(V target,V back,float distance,float width,float aperture,V focus)const{
        Lens c;
        c.width=width;
        c.target=target;c.eye=target+unit(back)*distance;
        c.aperture=aperture;c.focus=dot(c.eye-focus,unit(back));
        return c;
    }
    Lens opening(float time) const{
        float m=ss(.46,4.7,time);
        V center=mix(V{1200,1071,-250},V{450,1055,-121},m);
        return setup(center,unit(V{-.23f,.056f,1}),tall?3620:2250,
                     mix(tall?1920.f:2790.f,tall?1570.f:2270.f,m),5.4,center);
    }
    Lens overture(float t)const{
        auto doc=take.at(0).prop[LETTER].model;
        float glide=eased(ramp(.35f,4.2f,t));
        V center=doc.at({0,mix(222.f,128.f,glide),-.6f});
        V view=-doc.z;
        float from=tall?186:253;
        float dist=from*1.16f;
        Lens end=opening(0);
        float u=sat((t-5.30f)/(take.duration-5.34f));
        float k=smooth(u),z=ramp(.2f,1,k);
        V toward=unit(mix(view,unit(end.eye-end.target),smooth(ramp(.045,.7,k))));
        Lens c;
        c.width=expf(mix(logf(from),logf(end.width),k));
        c.target=mix(center,end.target,smooth(z));
        c.eye=c.target+toward*expf(mix(logf(dist),logf(len(end.target-end.eye)),k));
        V up=unit(mix(doc.y,Y,smooth(ramp(0,.65,k))));
        auto r=c.frame();
        c.roll=atan2f(-dot(r.x,up),dot(r.y,up));
        c.focus=len(c.target-c.eye);
        c.aperture=mix(1.2f,end.aperture,k);
        return c;
    }
    V mean(const Shot& shot,Role id,bool direction=false)const{
        V sum{};float count=0;
        for(int k=0;k<17;k++){
            auto& s=take.sec(mix(shot.start,shot.end,(k+.5f)/17));
            if(!s.actor[id].visible)continue;
            sum+=direction?s.actor[id].bone[HEAD].z:s.mark(id);count++;
        }
        return count?sum/count:V{};
    }
    Lens master(const Action& a)const{
        auto sh=a.shot;
        if(take.id=="01"&&sh.start==0)return opening(a.time);
        float t=smooth(ramp(sh.start,sh.end,a.time));
        V j=mean(sh,JUNE),f=mean(sh,FELIX),mid=(j+f)*.5f;
        float d=len(f-j);
        V line=horizontal(f-j);
        V back=unit(cross(line,Y));
        if(back.z<0)back=-back;
        if(fabsf(back.x)>.8f&&back.x<0&&mid.x<0)back=-back;
        V center=mid;
        center.y-=146;
        float width=std::max(1750.f,d+830);
        if(sh.kind==ESTABLISH)width+=390;
        if(sh.kind==TWO)width*=.95f;
        if(take.id=="13"&&a.time<7){width=3420;center={-472,1060,0};back=Z;}
        if(take.id=="10"&&a.time<33){width=1980;center={2224,1280,-390};back=unit(V{-.74f,.067f,.77f});}
        if(take.id=="10"&&a.time>40&&a.time<48){width=4430;center={100,1070,0};back=Z;}
        if(take.id=="19"&&a.time>59){width=3650;center={-615,959,-170};back=unit(V{.25f,.055f,1});}
        width*=1-sh.push*.14f*t;
        float distance=std::clamp(width*1.17f,1540.f,3450.f);
        return setup(center,back+Y*.116f,distance,tall?width*.89f:width,5.4,mid);
    }
    Lens cover(const Action& a)const{
        auto sh=a.shot;
        if(take.id=="00")return overture(a.time);
        if(sh.kind==INSERT){
            if(sh.item==TUMBLER){
                auto p=a.prop[TUMBLER].model;
                V spot=p.at({0,60,0});
                return setup(spot,V{-.18f,.25f,1},555,tall?172:327,4.8f,spot+Z*15);
            }
            V paper={1900,1120,-1608};
            return setup(paper,V{-.21f,.09f,1},820,tall?312:648,4,paper);
        }
        if(sh.kind<=TWO||sh.lead<0)return master(a);
        Role r=Role(sh.lead);
        Role other=sh.other>=0?Role(sh.other):r==JUNE?FELIX:JUNE;
        V m=mean(sh,r),face=horizontal(mean(sh,r,true)),listener=mean(sh,other);
        float t=smooth(ramp(sh.start,sh.end,a.time));
        V between=horizontal(listener-m);
        float s=face.x>=0?1:-1;
        bool over=sh.kind==OVER&&a.actor[other].visible&&len(m-listener)>640&&len(m-listener)<2110&&dot(between,face)>.64;
        bool close=sh.kind==CLOSE;
        float w=close?904:over?1260:1150;
        w*=1-(t-.24f)*sh.push*.115f;
        float lead=over?.134f:close?.086f:.109f;
        float D=w*(close?1.52f:1.26f);
        float down=close?-13:over?-89:-72;
        float height=close?54:95;
        V direction=rot(face,Y,-s*(close?.45f:.64f));
        if(over){
            float gap=len((listener-m)*V{1,0,1});
            D=gap+630;
            float shift=(lead+.425f*630.f/D)*w;
            direction=rot(between,Y,-s*asinf(sat(shift/gap)));
            height=std::clamp((listener.y-m.y)*.78f+124,-186.f,280.f);
        }
        if(m.x>2460){
            direction=unit(V{-.913f,0,.41f});D=1450;
        }else if(m.x>1660&&take.id=="10"&&a.time<33){
            direction=unit(V{1,0,-.65f});D=1350;
        }
        V right=cross(Y,direction);
        if(tall){w=close?438:over?646:523;down=close?-87:-138;lead*=.66f;}
        V center=m+Y*down+right*(s*lead*w);
        V focus=m+face*92;
        return setup(center,direction+Y*(height/D),D,w,over?12:close?9.1f:10,focus);
    }
    Light lights(const Action& a,Lens lens)const{
        Light l;
        float dawn=ss(4.86f,6.64f,a.clock);
        float sun=ss(6.12f,6.6f,a.clock);
        float lamp=a.lamp*(1-sun);
        auto frame=lens.frame();
        l.center=lens.target;
        l.span=std::clamp(lens.width*.82f,580.f,2650.f);
        float sign=a.shot.lead==FELIX||a.shot.lead==OKAFOR?-1:1;
        bool group=a.shot.kind<=TWO;
        l.key=group?V{.14f,.93f,.72f}:frame.dir(V{sign*.8f,.82f,.84f});
        l.rim=group?V{-.51f,.65f,-1}:frame.dir(V{-sign*1.1f,.29f,-.43f});
        l.keyRGB=mix(V{.43f,.7f,1.31f},V{1.88f,1.38f,1.13f},lamp);
        l.keyRGB=mix(l.keyRGB,V{2.71f,1.94f,1.41f},sun);
        l.skyRGB=mix(V{.135f,.21f,.415f},V{.28f,.28f,.33f},lamp)+dawn*V{.21f,.29f,.48f};
        l.rimRGB=mix(V{.31f,.62f,1.35f},V{1.82f,.95f,.37f},dawn);
        l.exposure=.57f*(1-a.blackout);l.dawn=dawn;l.lamp=lamp;
        if(take.id=="00"){
            l.exposure*=ss(0,.67,a.time);
            l.key=unit(mix(frame.dir({.17f,.45f,1}),unit(l.key),ss(6.8,9.8,a.time)));
            l.span=mix(330.f,l.span,ss(6,9.8,a.time));
        }
        auto& drop=a.prop[TUMBLER];
        if(drop.visible){
            l.cup=four(drop.model.o,38.5f);
            l.axis=four(drop.model.y,a.ice);
        }
        if(a.prop[LAPTOP].visible)
            l.screen=four(a.prop[LAPTOP].model.at({0,132,-124}),a.screen);
        if(a.prop[KETTLE].visible)
            l.spout=four(a.prop[KETTLE].model.at({-134,149,0}),a.kettle);
        return l;
    }
};
} // namespace jf
