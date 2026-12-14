// Run on the 30 Hz pose cache. Check motion before building the costly
// meshes and make sure the two aspect ratios frame the same beats.
#include "sightline.hpp"
#include <cstdio>

using namespace jf;
using namespace jf::curtain;
static float rotation(Frame a,Frame b){
    return acosf(std::clamp(.5f*(dot(a.x,b.x)+dot(a.y,b.y)+dot(a.z,b.z)-1),-1.f,1.f))*180/pi;
}
static P project(V point,Lens lens,float aspect){
    V q=lens.frame().local(point);
    if(q.z>=0)return {-1,-1};
    float scale=len(lens.eye-lens.target)/(-q.z*lens.width);
    return {.5f+q.x*scale,.5f-q.y*scale*aspect};
}
// Test the opening walk, the two short steps inward, the pad contacts
// between greetings and finger clearance as the hands pass one another.
struct WindowCheck {
    float drift=0,stretch=0,gap=1e6f,distance=1e6f,reach=0;
    int soles=0,rests[2]{};
    void test(const Take& take,const Action& a,const Action& last,Role role){
        const Pose& p=a.actor[role];
        const Pose& before=last.actor[role];
        float t=a.time;
        if(!p.visible||!before.visible||t<(role==JUNE?16.91f:9.59f))return;
        const Pose& standing=take.sec(30).actor[role];
        auto change=[&](int joint){
            auto size=[&](const Pose& q){return len(q.bone[joint].o-q.bone[joint-1].o);};
            return fabsf(size(p)-size(standing));
        };
        for(int k:{FOOT_L,FOOT_R}){
            auto flat=[&](Frame f){return f.o.y<ankleHeight(role)+3.4f&&fabsf(f.z.y)<1e-4f;};
            if(flat(p.bone[k])&&flat(before.bone[k])){
                ++soles;
                drift=std::max(drift,len(p.bone[k].o-before.bone[k].o));
            }
            stretch=std::max({stretch,change(k),change(k-1)});
        }
        if(t<30)return;
        int hand=role==JUNE?0:1;
        int wrist=hand?WRIST_R:WRIST_L;
        reach=std::max({reach,change(wrist),change(wrist-1)});
        bool resting=true;
        for(int j=0;j<5;j++)for(int k=0;k<4;k++){
            Q q=p.finger[hand][j][k];
            float height=q.y-q.w-955;
            gap=std::min(gap,height);
            if(k==3&&j<4)
                resting&=height>=0&&height<.25f&&q.z>=-2356&&q.z<=-2266&&fabsf(q.x+750)<836;
            if(role==JUNE)for(auto& digit:a.actor[FELIX].finger[1])for(Q v:digit)
                distance=std::min(distance,len(q.xyz-v.xyz)-v.w-q.w);
        }
        if(resting)rests[hand]++;
    }
    bool ready()const{
        printf("%d pair shoe checks, %.3f mm drift, %.3f mm leg stretch.\n",soles,drift,stretch);
        printf("Four-pad holds, June %d, Felix %d. Min height %.3f, min separation %.2f, arm stretch %.3f mm.\n",
               rests[0],rests[1],gap,distance,reach);
        return soles>4000&&drift<.1f&&stretch<.1f&&rests[0]>=750&&rests[1]>=750
            &&gap>=0&&distance>0&&reach<.1f;
    }
};
int main(){
    WindowCheck window;
    Take performance("20");
    Edit edit(performance);
    Call::prepare(performance);
    float spin=0,travel=0,separation=0;
    int grips=0,errors=0,angles=0,steps=0;
    float slip=0,stretch=0;
    float minimum=1e6;
    for(auto& a:performance.frames){
        int i=&a-performance.frames.data();
        if(!i||a.shot.start!=performance.frames[i-1].shot.start)angles++;
        for(int role=0;role<4;role++){
            auto& p=a.actor[role];
            if(!p.visible)continue;
            if(i&&(role==JUNE||role==FELIX))window.test(performance,a,performance.frames[i-1],Role(role));
            if(role==ADA&&a.time>=21.3f){
                const Pose& rest=performance.sec(23).actor[ADA];
                for(int j:{THIGH_L,THIGH_R}){
                    for(int k=j;k<=j+1;k++){
                        auto length=[&](const Pose& who){return len(who.bone[k+1].o-who.bone[k].o);};
                        stretch=std::max(stretch,fabsf(length(p)-length(rest)));
                    }
                    if(j==THIGH_L&&a.time<21.91f)continue;
                    ++steps;
                    V delta=p.bone[j+2].o-rest.bone[j+2].o;
                    float y=p.bone[j+2].o.y-ankleHeight(ADA)-flagstone;
                    slip=std::max({slip,fabsf(y),len(delta)});
                }
            }
            if(role==OKAFOR&&a.time>13.7f){
                Frame mug=coffeeFrame(p);
                if(dot(mug.y,Y)<.9999f)errors++;
                auto& hand=p.finger[1];
                for(int j=0;j<5;j++){
                    Q tip=hand[j][3];
                    V q=mug.local(tip.xyz);
                    float gap=simd_length(q.xz)-tip.w-mix(39.f,40.7f,ramp(11,95,q.y));
                    separation=std::max(separation,fabsf(gap));
                    for(int k=0;k<3;k++)for(int step=0;step<=36;step++){
                        Q m=mix(hand[j][k],hand[j][k+1],float(step)/36);
                        V local=mug.local(m.xyz);
                        float radius=simd_length(local.xz);
                        float wall=mix(39.f,40.7f,ramp(11,95,local.y));
                        minimum=std::min(minimum,radius-wall-m.w);
                        auto ring=[&](float y,float r,float bead){
                            float distance=hypotf(local.y-y,radius-r);
                            minimum=std::min(minimum,distance-bead-m.w);
                        };
                        ring(93,40.5f,1.64f);
                        ring(87,40.6f,.74f);
                        ring(9,38.61f,1.23f);
                    }
                }
                grips++;
            }
            if(!i||!performance.frames[i-1].actor[role].visible)continue;
            auto& before=performance.frames[i-1].actor[role];
            for(int j:{WRIST_L,WRIST_R}){
                Frame f=before.bone[j],g=p.bone[j];
                float angle=rotation(f,g),d=len(f.o-g.o);
                if(!(angle<=29&&d<=140)){
                    if(errors<12)fprintf(stderr,"frame %d, actor %d, wrist %d, %.2f degrees and %.2f mm\n",i,role,j,angle,d);
                    errors++;
                }
                spin=std::max(spin,angle);
                travel=std::max(travel,d);
            }
        }
    }
    printf("%zu frames, %d cuts including the first shot. Max wrist travel %.2f mm, rotation %.2f degrees.\n",
            performance.frames.size(),angles,travel,spin);
    printf("%d coffee poses, largest absolute pad-to-glaze gap %.3f mm.\n",grips,separation);
    printf("Tightest sampled finger clearance %.3f mm.\n",minimum);
    printf("%d planted shoe checks, %.3f mm drift, %.3f mm leg stretch.\n",steps,slip,stretch);
    if(steps<2000||slip>.1f||stretch>.1f)errors++;
    if(grips<1200||separation>.25f||minimum<-.1f||angles!=7)errors++;
    if(!window.ready())++errors;
    Sightline world;
    for(float aspect:{16/9.f,9/16.f}){
        Camera lens(performance,aspect);
        int checked=0,clipped=0,hidden=0;
        for(auto& a:performance.frames){
            Lens c=lens.cover(a);
            float t=a.time;
            auto point=[&](V p,Role role){
                P q=project(p,c,aspect);
                if(!(q.x>.02f&&q.x<.98f&&q.y>.03f&&q.y<.97f)){
                    if(clipped<4)fprintf(stderr,"%7.3fs, actor %d outside frame, %.3f %.3f\n",t,int(role),q.x,q.y);
                    ++clipped;
                }
                V hit{};
                int kind=0;
                if(world.blocked(c.eye,p,a.window,hit,kind)){
                    if(hidden<9||hidden%10==0)fprintf(stderr,"%7.3fs, actor %d behind m%d at (%.1f,%.1f,%.1f)\n",
                                                  t,int(role),kind,hit.x,hit.y,hit.z);
                    ++hidden;
                }
                ++checked;
            };
            auto face=[&](Role who){
                point(a.eyes(who),who);
                if(who==FELIX&&t>9.4f&&t<11.82f){
                    for(float side:{-1.f,1.f})
                        point(a.actor[who].skull(who).at({side*87,0,60}),who);
                }
            };
            if(t<2.75f||(t>=5.269f&&t<14.925f))face(FELIX);
            if(t>=3.877f&&t<4.78f)face(JUNE);
            if(t>=4.354f&&t<5.721f)face(ADA);
            if((t>=17.21f&&t<21.3f)||(t>=edit.toast()&&t<edit.lift)){
                face(OKAFOR);
                point(coffeeFrame(a.actor[OKAFOR]).at({0,79,0}),OKAFOR);
            }
            if((t>=21.3f&&t<26.4f)||(t>=edit.child()&&t<edit.toast()))face(ADA);
            if((t>=32.201f&&t<edit.child())||(t>=edit.company()&&t<edit.lift)){
                face(JUNE);face(FELIX);
            }
        }
        printf("%.4f aspect, %d projected subjects, %d clipped, %d obscured.\n",aspect,checked,clipped,hidden);
        errors+=clipped+hidden;
    }
    return errors?1:0;
}
