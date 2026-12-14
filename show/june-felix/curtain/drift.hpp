#pragma once
#include "pavement.hpp"

namespace jf::curtain {
// Seconds, mm in the set and m/s in the integrator. Shoot for a resting
// place on the street by solving for the prevailing wind at release.
// Changes of heading, lift, drag and gusts act throughout the descent.
struct Fall {
    struct Cue {
        V bud;
        float landing,x,z,size;
        unsigned color,seed;
    };
    Mesh blade;
    Cue cue;
    struct Pose {V p; float yaw,pitch,bank;};
    vector<Pose> path;
    static constexpr float hz=240,dt=1/hz;
    float start,stop,floor,tilt;
    V initial{};
    float turn,phase,frequency,rise;
    void cut(){
        // Five lobes, turned-up rim, curled tip. Keep the same vein
        // coordinates and transmission as the leaves in the crown.
        constexpr P outline[]={{0,0},{-.198f,.021f},{-.286f,.068f},{-.269f,.142f},{-.371f,.129f},
            {-.405f,.182f},{-.531f,.2f},{-.418f,.302f},{-.436f,.342f},{-.281f,.413f},
            {-.337f,.504f},{-.301f,.558f},{-.452f,.748f},{-.267f,.681f},{-.229f,.702f},
            {-.137f,.573f},{-.148f,.785f},{-.106f,.753f},{-.01f,1},
            {.109f,.776f},{.149f,.819f},{.131f,.561f},{.237f,.711f},{.271f,.692f},
            {.422f,.753f},{.342f,.583f},{.363f,.514f},{.289f,.402f},{.465f,.343f},
            {.413f,.299f},{.536f,.192f},{.411f,.193f},{.363f,.137f},{.279f,.139f},
            {.283f,.064f},{.196f,.024f}};
        auto position=[&](float s,float t){
            float w=.278f*sinf(phase+5.361f*t+2.157f*s);
            float h=(.189f+w*.379f)*fabsf(s)+.247f*sq(t-.419f);
            return cue.size*V{s+.019f*sinf(4*t),h,t-.401f};
        };
        Paint dye{cue.color,LEAF,.637f};
        auto add=[&](P uv){
            float s=uv.x,t=uv.y;
            V ds=position(s+.001f,t)-position(s-.001f,t);
            V dv=position(s,t+.001f)-position(s,t-.001f);
            float tone=.973f+.103f*sinf(17*t-28*s)-.166f*sq(1.57f*s)-.103f*t*t;
            blade.v.emplace_back(position(s,t),dye.tint(tone),Q{s,t,cue.size,.854f},unit(cross(dv,ds)));
            blade.v.back().c.w=-10.5f;
        };
        const P hub{0,.344f};
        constexpr uint32_t count=std::size(outline);
        add(hub);
        for(int k=0;k<4;k++){
            for(P p:outline)add(mix(hub,p,(k+1)*.25f));
            for(uint32_t j=0;j<count;j++){
                uint32_t a=1+k*count+j,b=1+k*count+(j+1)%count;
                if(!k)blade.tri.insert(blade.tri.end(),{0,a,b});
                else blade.quad(a-count,a,b,b-count);
            }
        }
        initial=position(0,0)+cue.size*V{-.026f,.036f,-.231f};
        blade.rod(initial,position(0,.094f),.009f*cue.size,dye.tint(.689f),7);
        for(auto& v:blade.v)v.p.w+=128;
    }
    static V branch(V p,float t){
        // The same low-frequency displacement as street.metal::breeze.
        V q=p*.001f;
        float front=1.317f*t-.923f*q.x+.437f*q.z;
        float wake=2.163f*t-.781f*q.y+1.416f*q.z;
        float gust=sinf(front)+.421f*sinf(.412f*front+2.751f);
        V arc={31*gust+8*sinf(wake),1.61f*sinf(wake),11*sinf(.947f*front-2)};
        V shake={5.1f*cosf(front+3*q.y),4.1f*sinf(wake+q.x),5.72f*sinf(1.9f*front+q.y)};
        return p+arc*ss(-8.3f,.9f,q.y)+shake*ss(-7,-2,q.y);
    }
    Frame basis(Pose a)const{
        return Frame{a.p}.turn(X,tilt).turn(Y,a.yaw).turn(X,a.pitch).turn(Z,a.bank);
    }
    Pose bound(float t)const{
        Pose a={branch(cue.bud,t),turn,.477f+.147f*sinf(5.7f*t+phase),.086f*sinf(4.3f*t)};
        a.p-=basis(a).dir(initial);
        return a;
    }
    float elevation(V p)const{return cue.z>kerb?flagstone:roadCrown(p.z);}
    float foot(Frame a)const{
        float low=1.e9f;
        for(auto& v:blade.v){
            V p=a.at(v.p.xyz);
            low=std::min(low,p.y-elevation(p));
        }
        return low;
    }
    V fly(V prevailing){
        path.clear();
        Pose a=bound(start);
        path.push_back(a);
        V velocity=(bound(start+dt).p-bound(start-dt).p)*(.5f*hz*.001f);
        float spin=.677f*sinf(phase),pitch=0,bank=0;
        float age=0;
        // A leaf is a very light plate. Drag is much larger normal
        // to the lamina than edge-on. The rocking reverses the lift.
        for(int i=1;i<=int(14*hz);++i){
            age=dt*i;
            float wave=frequency*age+phase+.467f*sinf(2.25f*age+phase);
            float gust=1.317f*(start+age)-.000923f*a.p.x+.000437f*a.p.z;
            V wind=prevailing+V{.267f*sinf(gust),.171f*cosf(2.147f*age+phase),
                                .201f*sinf(1.121f*gust+phase)};
            V flow=wind-velocity;
            float speed=len(flow);
            V up=basis(a).y;
            float normal=dot(flow,up);
            V force=flow*(.744f*speed)+up*(rise*normal*fabsf(normal));
            velocity+=dt*(force-9.81f*Y);
            a.p+=velocity*(1000*dt);
            float flap=ss(.19f,1.13f,speed);
            float sway=.741f*sinf(wave)+.17f*cosf(.788f*wave);
            float nod=.269f*cosf(wave)+.18f*sinf(.587f*wave);
            spin+=dt*(1.34f*sinf(.269f*wave)+.838f*cosf(wave)+.697f*sinf(phase)-.917f*spin);
            bank+=dt*(178*(flap*sway-a.bank)-13*bank);
            pitch+=dt*(146*(flap*nod-a.pitch)-11*pitch);
            a.yaw+=dt*spin;a.pitch+=dt*pitch;a.bank+=dt*bank;
            float gap=a.p.y-floor;
            if(gap<cue.size){
                float clear=foot(basis(a));
                if(clear<.4f){
                    a.p.y+=.4f-clear;
                    break;
                }
            }
            path.push_back(a);
        }
        path.push_back(a);
        stop=start+age;
        // A short, inelastic skip followed by a damped roll onto the
        // vein. Recompute support from the actual lobes and petiole.
        for(int i=1;i<=int(hz*.56f);i++){
            float t=dt*i;
            float settled=ss(.56f,.236f,t);
            float rock=expf(-8.32f*t)*cosf(21.5f*t)*settled;
            float slide=(1-expf(-10.13f*std::min(t,.5f)))*.0971f;
            Pose b={a.p+velocity*(1000*slide),a.yaw+spin*slide,a.pitch*rock,a.bank*rock};
            float hop=std::max(0.f,-.251f*velocity.y*t-4.905f*t*t);
            b.p.y+=.4f+1000*hop-foot(basis(b));
            path.push_back(b);
        }
        return path.back().p;
    }
    explicit Fall(Cue c):cue(c){
        Dice d{cue.seed};
        turn=d.range(0,tau);phase=d.range(0,tau);
        rise=d.range(6.337f,8.681f);
        frequency=d.range(8.6f,12.9f);
        cut();
        floor=elevation(V{0,0,cue.z});
        tilt=cue.z>kerb?0:.02715f*(1-2*ramp(kerb,opposite,cue.z));
        V goal={cue.x,floor,cue.z};
        float duration=(cue.bud.y-floor)*.000691f;
        V wind=(goal-cue.bud)*(.001f/duration)*V{1,0,1};
        start=cue.landing-duration;
        path.reserve(15*int(hz));
        for(int k=0;k<8;k++){
            V end=fly(wind);
            if(k==7)break;
            wind+=(goal-end)*(.001f/(stop-start))*V{1,0,1};
            start+=cue.landing-stop;
        }
    }
    Frame frame(float time)const{
        if(time<=start)return basis(bound(time));
        float t=std::min(float(path.size()-1),hz*(time-start));
        int i=std::min(int(t),int(path.size())-2);
        Pose a=path[i],b=path[i+1];
        float f=t-i;
        auto k=basis({mix(a.p,b.p,f),mix(a.yaw,b.yaw,f),mix(a.pitch,b.pitch,f),mix(a.bank,b.bank,f)});
        if(k.o.y-floor<cue.size)k.o.y+=std::max(0.f,.3f-foot(k));
        return k;
    }
};
struct Drifts {
    vector<Fall> leaves;
    Drifts(){
        // Surveyed stem positions on the two planes outside the bakery.
        constexpr Fall::Cue cues[]={
            {{-4128,1292,-6782},19.36f,113,-7055,143,0xd99c32,67283},
            {{-4158,1793,-5699},21.66f,812,-5751,100,0xae551f,67826},
            {{-3757,-347,-6033},23.73f,2080,-6888,141,0xec7732,68369},
            {{2258,-3163,-5727},24.9f,2538,-5869,99,0xa67923,68912},
            {{-3346,323,-5832},26.1f,650,-6812,119,0xeeb143,69455},
            {{-3312,-800,-4837},28.62f,-573,-4792,124,0x855d28,69998},
            {{2874,1122,-5525},33.89f,3362,-5221,138,0xe2af32,70541},
            {{-3947,1835,-5150},34.56f,1851,-5117,97,0xd77537,71084},
            {{-3608,-1700,-4541},36.48f,-1281,-5460,132,0xdb592e,71627},
            {{-4087,1195,-5094},41.42f,665,-5334,152,0xdfb72d,72170},
            {{-4144,1288,-6772},46.31f,2054,-7070,114,0xdaa024,72713},
            {{-3782,-741,-5654},48.21f,1202,-6933,134,0xffa93e,73256},
            {{-4300,1971,-6570},49.16f,2550,-7211,84,0xd17528,73799},
            {{2885,1109,-5529},51.18f,2627,-5750,113,0xedad34,74342},
            {{-3328,-805,-4844},54.73f,-641,-5192,99,0xd46324,74885},
            {{-4328,2407,-6523},60.6f,1483,-7496,143,0xdbac24,75428},
            {{-3653,94,-6689},63.86f,241,-5417,119,0xdb7529,75971},
            {{-4443,1445,-6450},65.72f,1698,-5364,176,0xfb9235,76514},
            {{2207,1534,-6409},64.83f,2528,-6216,127,0xeca432,77057},
            {{-4169,1780,-5697},67.87f,2926,-5850,139,0xde6532,77600},
        };
        for(auto c:cues)leaves.emplace_back(c);
    }
    static const Drifts& air(){static const Drifts result;return result;}
    void draw(Mesh& g,float time)const{
        for(auto& leaf:leaves){
            Scope pose(g,leaf.frame(time));
            g.add(leaf.blade);
        }
    }
};
} // namespace jf::curtain
