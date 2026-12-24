// Run on the 30 Hz pose cache. Check motion before building the costly
// meshes and make sure the two aspect ratios frame the same beats.
#ifndef JF_CURTAIN
#define JF_CURTAIN 1
#endif
#include "../sequence.hpp"
#include "../wardrobe.hpp"
#include "sightline.hpp"
#include "check-door.hpp"
#include "passage.hpp"
#include "coast.hpp"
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
// Check individual sole vertices against the parquet, doormat and
// landing, including the instant one heel crosses the mat edge.
static bool verifyDeparture(const Take& take){
    int contacts=0,flight=0,frames=0,running=0;
    float minY=1e6f,nearest=1e6f,drift=0,stretch=0,hover=0;
    for(Role role:{ADA,FELIX}){
        Threshold floor(role);
        float dimensions[4]{};
        int air=0;
        for(int i=0;i<=285;++i){
            auto& p=take.frames.at(i).actor[role];
            if(!p.visible)continue;
            float lower=1e6;
            for(int j:{0,1}){
                int k=j?THIGH_R:THIGH_L;
                Frame foot=p.bone[k+2];
                float gap=floor.gap(foot,j);
                lower=std::min(lower,gap);
                minY=std::min(minY,gap);
                for(int a=0;a<2;a++){
                    float& d=dimensions[2*j+a];
                    float segment=len(p.bone[k+a+1].o-p.bone[k+a].o);
                    if(!d)d=segment;
                    stretch=std::max(stretch,fabsf(segment-d));
                }
                if(role==FELIX&&i>=174&&i<=219){
                    auto& mark=take.frames.at(174).actor[FELIX].bone[k+2];
                    drift=std::max(drift,len(foot.o-mark.o));
                }
                ++frames;
            }
            if(lower<.2f)++contacts;
            if(role==ADA&&i>=130&&i<=192){
                V d=p.bone[FOOT_L].o-p.bone[FOOT_R].o;
                nearest=std::min(nearest,simd_length(d.xz));
                if(lower>4){
                    ++running;
                    flight=std::max(flight,++air);
                }else air=0;
            }
            if(role==FELIX)hover=std::max(hover,lower);
        }
    }
    printf("%d sole samples, %d grounded frames. Lowest %.3f, leg stretch %.3f mm. "
           "Ada %.1f mm between ankles, %d airborne frames, longest %d. "
           "Felix %.3f mm lift, %.3f mm drift during wave.\n",
           frames,contacts,minY,stretch,nearest,running,flight,hover,drift);
    return frames>990&&contacts>450&&minY>=-.06f&&stretch<.1f&&nearest>100&&
        running>=14&&running<=22&&flight<=3&&hover<.1f&&drift<.05f;
}
// The hallway must end short of the adjoining flat. Test the part
// behind the waving hand including the picture frame and coat rail.
static bool verifyHall(const Obstructions& set){
    float edge=1e6f,rail=-1e6f;
    int rear=0,panel=0;
    for(size_t i=0;i<set.mesh.v.size();i++){
        const auto& v=set.mesh.v[i];
        V p=v.p.xyz;
        if(p.z< -1718||p.z>479||p.y<16||p.y>2500||p.x<2584)continue;
        if(i>=set.boundary){
            edge=std::min(edge,p.x);++rear;
        }else{
            rail=std::max(rail,p.x);++panel;
        }
    }
    printf("%d hall vertices and %d behind landing. Last %.1f, first %.1f, gap %.1f mm.\n",panel,rear,rail,edge,edge-rail);
    return panel>0&&rear>0&&edge>rail;
}
// Bound every triangle against the other performer's depth in small
// columns along the aisle. This also catches Ada's buns and satchel
// brushing Felix's cuff in the two frames before he raises his arm.
static bool verifyPass(const Take& take){
    constexpr int nx=100,ny=92;
    constexpr float cell=26;
    float clearance=1e6f;
    int tested=0;
    Mesh body;
    for(int i=154;i<=165;++i){
        float depth[nx][ny];
        for(auto& stripe:depth)std::fill_n(stripe,ny,-1e6f);
        for(Role role:{FELIX,ADA}){
            body.reset();
            Costume(body,role,take.frames.at(i).actor[role]).build();
            for(size_t k=0;k<body.tri.size();k+=3){
                V a=body.v[body.tri[k]].p.xyz;
                V b=body.v[body.tri[k+1]].p.xyz;
                V c=body.v[body.tri[k+2]].p.xyz;
                V lo=simd_min(simd_min(a,b),c),hi=simd_max(simd_max(a,b),c);
                int x0=int(floorf(lo.x/cell)),x1=int(floorf(hi.x/cell));
                int y0=int(floorf(lo.y/cell))+1,y1=int(floorf(hi.y/cell))+1;
                if(x0<0||x1>=nx||y0<0||y1>=ny)return false;
                for(int x=x0;x<=x1;++x)for(int y=y0;y<=y1;++y){
                    float& m=depth[x][y];
                    if(role==FELIX)m=std::max(m,hi.z);
                    else if(m> -1e6f){
                        clearance=std::min(clearance,lo.z-m);++tested;
                    }
                }
            }
        }
    }
    printf("%d depth checks in the aisle, %.1f mm clear.\n",tested,clearance);
    return tested&&clearance>30;
}
// Project the finger joints with their radii, including the thumb on
// the returning arc. Leave a circle of 120 mm around each eye line.
// Report gaps in output pixels, separately for each UHD framing.
struct SaluteCheck {
    int frames=0;
    float face=1e6f,pair=1e6f,close=1e6f;
    void test(const Action& a,const Lens& c,const Edit& edit,float aspect){
        float t=a.time;
        bool featured=t>=edit.groove&&t<edit.child();
        if(t<32||t>=edit.lift||(t>=edit.child()&&t<edit.company()))return;
        float width=aspect>1?3840.f:2160.f;
        auto circle=[&](V p,float r){
            P centre=project(p,c,aspect)*P{width,width/aspect};
            float radius=width*len(c.eye-c.target)*r/(-c.frame().local(p).z*c.width);
            return V{centre.x,centre.y,radius};
        };
        auto gap=[](V a,V b){return simd_length(a.xy-b.xy)-a.z-b.z;};
        V fingers[2][20];
        for(Role who:{JUNE,FELIX}){
            V eyes=circle(a.eyes(who),120);
            int count=0;
            for(auto& digit:a.actor[who].finger[who==FELIX])for(Q q:digit){
                V dot=circle(q.xyz,q.w);
                fingers[who][count++]=dot;
                face=std::min(face,gap(eyes,dot));
                if(featured)close=std::min(close,gap(eyes,dot));
            }
        }
        for(V left:fingers[0])for(V right:fingers[1])pair=std::min(pair,gap(left,right));
        ++frames;
    }
    bool ready()const{
        printf("%d wave frames. Finger marks %.1f px apart, %.1f px from face, %.1f px in close-up.\n",
               frames,pair,face,close);
        return frames>500&&pair>17&&face>2&&close>19;
    }
};
// Test the opening walk, the steps into the bay, the pad contacts
// between greetings and finger clearance as the hands pass one another.
struct WindowCheck {
    static constexpr float PADS=.6f;     // mm a resting fingertip may stand off the sill: less than a pixel in the closest shot
    float drift=0,stretch=0,gap=1e6f,distance=1e6f,reach=0;
    int soles=0,rests[2]{};
    float maxGap=0;
    Mesh skin;
    // Measure the tessellated pads over the finite width of the sill.
    // The rounded tips extend beyond the phalanx radii in the motion data.
    void fingertips(const Pose& p,Role role,int side){
        Head h(role,p.e,p.convergence);
        float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334;
        skin.reset();
        Hand hand(skin,p,h,scale,side);
        hand.sweep();hand.web();
        float highest=-1e6;
        for(int d=0;d<5;d++){
            size_t start=skin.v.size();
            hand.finger(d);
            float lowest=1e6;
            for(size_t j=start;j<skin.v.size();j++){
                Q q=skin.v[j].p;
                if(q.z< -2361.5f-oriel||q.z> -2262.5f-oriel||fabsf(q.x+750)>901)continue;
                lowest=std::min(lowest,q.y-955);
            }
            gap=std::min(lowest,gap);
            if(d<4)highest=std::max(highest,lowest);
        }
        if(highest<PADS){rests[side]++;maxGap=std::max(maxGap,highest);}
    }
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
        if(t<21.3f)return;
        int hand=role==JUNE?0:1;
        int wrist=hand?WRIST_R:WRIST_L;
        reach=std::max({reach,change(wrist),change(wrist-1)});
        if(p.bone[wrist].o.y<1116)fingertips(p,role,hand);
        if(role==JUNE)
            for(auto& digit:p.finger[0])for(Q q:digit)
                for(auto& other:a.actor[FELIX].finger[1])for(Q v:other)
                    distance=std::min(distance,len(q.xyz-v.xyz)-v.w-q.w);
    }
    bool ready()const{
        printf("%d pair shoe checks, %.3f mm drift, %.3f mm leg stretch.\n",soles,drift,stretch);
        printf("Four-pad holds, June %d, Felix %d. Pad heights %.3f..%.3f, min separation %.2f, arm stretch %.3f mm.\n",
               rests[0],rests[1],gap,maxGap,distance,reach);
        return soles>4000&&drift<.1f&&stretch<.1f&&rests[0]>=950&&rests[1]>=950
            &&gap>=0&&distance>0&&reach<.1f;
    }
};
// Guard against drifting across a face or falling through the street.
// Check a disc that encloses each blade plus a 180 mm margin at the
// face. Leaves further down the ray can pass *behind* the cast.
struct DriftCheck {
    float nearest=1.e7f,contact=1.e7f;
    int tested=0;
    void frame(Lens c,V face,float t){
        V d=face-c.eye;
        for(auto& leaf:Drifts::air().leaves){
            V p=leaf.frame(t).o-c.eye;
            float h=dot(p,d)/dot(d,d);
            if(h<=0||h>1.05f)continue;
            float clearance=len(p-d*h)-.68f*leaf.cue.size-h*180;
            nearest=std::min(nearest,clearance);
            ++tested;
        }
    }
    bool land(){
        float error=0,drift=0;
        for(auto& leaf:Drifts::air().leaves){
            V end=leaf.frame(100).o;
            error=std::max(error,fabsf(leaf.stop-leaf.cue.landing));
            drift=std::max(drift,len((end-V{leaf.cue.x,0,leaf.cue.z})*V{1,0,1}));
            for(int j=-121;j<=296;j++){
                Frame a=leaf.frame(leaf.stop+j/480.f);
                contact=std::min(contact,leaf.foot(a));
            }
        }
        printf("%zu falling leaves within %.3fs and %.2f mm of marks, %.3f mm above road. "
               "%d face checks, %.1f mm clear.\n",Drifts::air().leaves.size(),error,drift,contact,tested,nearest);
        return nearest>0&&contact>=0&&contact<1&&tested>0&&error<.041f&&drift<8;
    }
};
// Test the bearing on the crane, not the wrapped Euler angle, as
// the lens crosses south. Watch the profile at frame rate, and hold
// the sun and the far tower inside both delivery gates.
struct RiverCheck {
    float aspect;
    int samples=0,landmarks=0,bad=0;
    float peak=0,accel=0,minimum=1e6f,prev=0;
    V last{};
    explicit RiverCheck(float gate):aspect(gate){}
    void frame(const Lens& c,float t,const Edit& edit){
        if(t<edit.lift-.18f)return;
        V d=unit(c.target-c.eye);
        if(samples){
            float step=atan2f(last.x*d.z-last.z*d.x,last.x*d.x+last.z*d.z)/deg;
            float rate=step*30;
            if(samples>=2)accel=std::max(accel,30*fabsf(rate-prev));
            minimum=std::min(minimum,rate);
            peak=std::max(peak,rate);
            prev=rate;
        }
        ++samples;
        last=d;
        if(t<mix(edit.lift-.18f,edit.button,9.98f/35.692f))return;
        auto mustSee=[&](V point){
            P q=project(point,c,aspect);
            if(!(q.x>.048f&&q.x<.952f&&q.y>.045f&&q.y<.955f))++bad;
            ++landmarks;
        };
        mustSee(c.eye+V{-.47f,.256f,-1}*1.e6f);
        mustSee(Exchange::axle(0,t).o);
        for(float s:{-Suspension::station,Suspension::station}){
            // The portrait camera frames the far tower and the span.
            if(aspect<1&&s<0)continue;
            for(float side:{-1.f,1.f}){
                auto point=Suspension::axis().at({s,53.71f,Suspension::gauge*side});
                mustSee(1000*point);
            }
        }
    }
    bool ready()const{
        printf("Pan %.2f..%.2f deg/s, peak acceleration %.2f deg/s². %d harbour points, %d clipped.\n",
               minimum,peak,accel,landmarks,bad);
        return landmarks>0&&bad==0&&minimum>-.01f&&peak<36&&accel<20;
    }
};
// Clip the city to the road prism one panel at a time. This catches
// a pier cap breaking the tarmac as well as a low tower or a parapet
// inside the mirrors. Three millimetres exclude the asphalt itself.
static int obstructions(const Mesh& city,const vector<P>& profile){
    int hits=0;
    Frame axis=Suspension::axis();
    for(size_t i=0;i<city.tri.size();i+=3){
        V tri[3],lo=vec(1e6),hi=vec(-1e6);
        for(int j=0;j<3;++j){
            V p=axis.local(city.v[city.tri[i+j]].p.xyz*.001f);
            lo=simd_min(lo,p);hi=simd_max(hi,p);tri[j]=p;
        }
        constexpr float width=3.91f,top=3.81f;
        if(lo.z>width||hi.z< -width||hi.x<profile.front().x||lo.x>profile.back().x)continue;
        for(size_t k=1;k<profile.size();k++){
            P a=profile[k-1],b=profile[k];
            if(hi.x<a.x||lo.x>b.x||hi.y<std::min(a.y,b.y)||lo.y>std::max(a.y,b.y)+top)continue;
            V polygon[12],tmp[12];
            int n=3;
            for(int j=0;j<3;j++){
                V p=tri[j];
                p.y-=mix(a.y,b.y,(p.x-a.x)/(b.x-a.x));
                polygon[j]=p;
            }
            auto plane=[&](int d,float border,float sign){
                int m=0;
                for(int j=0;j<n;j++){
                    V p=polygon[j],q=polygon[j+1==n?0:j+1];
                    float h=(p[d]-border)*sign,g=(q[d]-border)*sign;
                    if(h>=0)tmp[m++]=p;
                    if((h>=0)!=(g>=0))tmp[m++]=mix(p,q,h/(h-g));
                }
                n=m;std::copy_n(tmp,n,polygon);
            };
            plane(0,a.x,1);plane(0,b.x,-1);
            plane(1,.003f,1);plane(1,top,-1);
            plane(2,-width,1);plane(2,width,-1);
            if(n){
                if(hits<4)printf("Blocked %.3f m, %.3f m above deck, z %.3f\n",
                                  polygon[0].x,polygon[0].y,polygon[0].z);
                ++hits;
                break;
            }
        }
    }
    return hits;
}
// Bound the moving hull in all six directions, including the flag.
struct Sounding {
    V low=vec(1e9f),high=vec(-1e9f);
    void add(V point){
        low=simd_min(low,point);high=simd_max(high,point);
    }
    template<class F> void corners(F point)const{
        for(float x:{low.x,high.x})for(float y:{low.y,high.y})
            for(float z:{low.z,high.z})point(V{x,y,z});
    }
    bool overlap(const Sounding& b)const{
        return low.x<=b.high.x&&high.x>=b.low.x&&low.z<=b.high.z&&high.z>=b.low.z;
    }
};
// Conservative clearance over an entire interval, even between the
// motion samples. Include every primary, the fork and the beak.
struct Formation {
    vector<Sounding> route;
    float separation=1e9,roof=1e9,force=0,speed=0,radius=0;
    int projected[2][3]{};
    Formation(){
        int stride=0;
        for(auto v:Flight::shapes(stride)){
            float r=len(v.p.xyz)*.001f;
            if(!std::isfinite(r+len(v.n.xyz)))throw std::runtime_error("Invalid swift vertex");
            radius=std::max(radius,r);
        }
        // Intervals are 1/120 s. The 4 cm margin covers the vertical
        // wingbeat and the sagitta of a turn between either endpoint.
        V padding=vec(radius+.04f);
        for(int k=60*120;k<=105*120;++k){
            float t=float(k)/120;
            for(int i=0;i<Flight::birds;++i){
                auto a=Flight::path(i,t);
                V b=Flight::path(i,t+1.f/120).p;
                speed=std::max(speed,len(a.v));
                force=std::max(force,len(a.a));
                route.push_back({simd_min(a.p,b)-padding,simd_max(a.p,b)+padding});
                for(int j=0;j<i;++j){
                    V q=Flight::path(j,t).p;
                    separation=std::min(separation,len(a.p-q)-2*radius);
                }
            }
        }
    }
    void check(const Mesh& g){
        vector<Sounding> sites;
        for(size_t i=0;i<g.tri.size();i+=3){
            if(int(g.v[g.tri[i]].p.w)%32==SKY)continue;
            V p=g.v[g.tri[i]].p.xyz;
            V q=g.v[g.tri[i+1]].p.xyz;
            V r=g.v[g.tri[i+2]].p.xyz;
            V high=simd_max(simd_max(p,q),r)*.001f;
            if(high.y<9||high.z< -311||high.x< -367)continue;
            V low=simd_min(simd_min(p,q),r)*.001f;
            if(low.z>71||low.x>27)continue;
            sites.push_back({low,high});
        }
        // Use the envelope for a third of a second as a broad pass.
        for(size_t base=0;base<route.size();base+=Flight::birds*40){
            size_t end=std::min(base+Flight::birds*40,route.size());
            Sounding span;
            for(size_t j=base;j<end;++j){
                span.add(route[j].low);span.add(route[j].high);
            }
            for(auto& box:sites){
                if(!span.overlap(box)||span.low.y-box.high.y>=roof)continue;
                for(size_t j=base;j<end;++j){
                    auto& bird=route[j];
                    if(bird.overlap(box))
                        roof=std::min(roof,bird.low.y-box.high.y);
                }
            }
        }
    }
    void gate(Lens lens,float aspect,float t){
        if(t<68||t>76)return;
        for(int i=0;i<Flight::birds;++i){
            P p=project(Flight::frame(i,t).o,lens,aspect);
            if(p.x>.05f&&p.x<.95f&&p.y>.05f&&p.y<.95f)
                ++projected[aspect<1][i];
        }
    }
    bool ready()const{
        int frames=1000;
        for(auto& gate:projected)for(int n:gate)frames=std::min(frames,n);
        printf("Swifts, %.1f m/s, %.1f m/s². %.2f m above roofs, %.2f m apart, %d frames in both gates or more.\n",
               speed,force,roof,separation,frames);
        return frames>120&&speed<18&&force<13&&roof>.3f&&separation>.7f;
    }
};
struct Crossing {
    Sounding vessel;
    int projected=0,outside=0;
    Crossing(){
        Mesh packet;
        Passage::vehicle(packet,Passage::ferry);
        for(auto v:packet.v)vessel.add(v.p.xyz*.001f);
        vessel.low-=V{.033f,.081f,.232f};vessel.high+=V{.033f,.081f,.232f};
    }
    void gate(Lens lens,float aspect,float t){
        if(aspect>1?t<76.f:(t<82.711f||t>93.831f))return;
        Frame at=Ferry::frame(t);
        vessel.corners([&](V p){
            P a=project(at.at(1000*p),lens,aspect);
            ++projected;
            if(a.x<.037f||a.x>.963f||a.y<.031f||a.y>.969f)++outside;
        });
    }
    bool sail(const Mesh& city,const Take& take)const{
        vector<Sounding> frames,nearby;
        Sounding all;
        float minSpeed=1000,maxSpeed=0;
        for(auto& f:take.frames){
            if(f.time<60)continue;
            Frame boat=Ferry::frame(f.time);
            Sounding frame;
            vessel.corners([&](V p){
                V q=boat.at(1000*p)*.001f;
                frame.add(q);all.add(q);
            });
            frames.push_back(frame);
            float speed=.03f*len(boat.o-Ferry::frame(f.time-1.f/30).o);
            minSpeed=std::min(minSpeed,speed);maxSpeed=std::max(maxSpeed,speed);
        }
        for(size_t i=0;i<city.tri.size();i+=3){
            Sounding face;
            for(int j=0;j<3;j++)face.add(city.v[city.tri[i+j]].p.xyz*.001f);
            if(all.overlap(face))nearby.push_back(face);
        }
        float margin=1000;
        for(auto& a:frames)for(auto& b:nearby)
            if(a.overlap(b))margin=std::min(margin,b.low.y-a.high.y);
        printf("Ferry %.2f..%.2f m/s. Overhead clearance >= %.2f m. %d of %d gate tests clipped.\n",
               minSpeed,maxSpeed,margin,outside,projected);
        return projected&&outside==0&&minSpeed>Ferry::speed-.01f&&maxSpeed<Ferry::speed+.1f&&margin>3&&margin<10;
    }
};
// Test the actual hull, hanging tyres and both mooring lines against
// the pile and deck envelopes. Bound each moving rope triangle rather
// than testing a point halfway along the rope.
static bool atBerth(const Take& take){
    Mesh lighter;
    Passage::vehicle(lighter,Passage::barge);
    vector<V> hull;
    vector<size_t> cords;
    for(auto& v:lighter.v)if(v.c.w!=-27&&v.p.z< -3130)hull.push_back(v.p.xyz);
    for(size_t j=0;j<lighter.tri.size();j+=3)
        if(lighter.v[lighter.tri[j]].c.w== -27)cords.push_back(j);
    if(hull.empty()||cords.empty())return false;
    constexpr float edge=Wharves::wallZ+Wharves::depth;
    float first=Wharves::basin-Wharves::beam*.5f+Wharves::piling(0);
    float channel=10,stage=10,rope=10;
    int samples=0;
    for(const auto& frame:take.frames){
        if(frame.time<60)continue;
        Frame pose=Passage::frame(Passage::barge,frame.time);
        for(V p:hull)
            channel=std::min(channel,pose.at(p).z*.001f-(edge+.115f+.482f));
        for(auto j:cords){
            Sounding line;
            for(int i=0;i<3;++i){
                const auto& v=lighter.v[lighter.tri[j+i]];
                line.add(.001f*mix(pose.at(v.p.xyz),v.uv.xyz,v.uv.w));
            }
            if(line.low.z<edge+.135f)stage=std::min(stage,line.low.y-Wharves::quay);
            int k=int(roundf(((line.low.x+line.high.x)*.5f-first)/Wharves::spacing));
            V axis={first+k*Wharves::spacing,0,edge+.115f};
            V separation=simd_max(axis-line.high,line.low-axis)-V{.296f,0,.318f};
            rope=std::min(rope,std::max(separation.x,separation.z));
        }
        ++samples;
    }
    printf("%d lighter poses. Fenders %.3f m, ropes %.3f m from piles and %.3f m above paving.\n",
           samples,channel,rope,stage);
    return samples&&channel>.05f&&stage>.05f&&rope>.02f;
}
// Test through the bridge, including the hanging cables. Samples on
// the lip of the glass sit just beyond the tips of the two hands.
static bool verifyClock(const Take& take,Obstructions& buildings){
    buildings.index();
    int eyes=0,hidden=0;
    float worst=0;
    for(float aspect:{16/9.f,9/16.f}){
        Camera camera(take,aspect);
        for(const auto& f:take.frames){
            if(f.time<71.4f)continue;
            Lens lens=camera.cover(f);
            auto transforms=Passage::poses(f.time);
            for(int face=0;face<4;++face){
                Frame front=Frame{1000*Exchange::origin}.turn(Y,face*.5f*pi);
                for(int k:{0,1}){
                    Frame hand=transforms[Passage::clock+2*face+k];
                    // Compare with the book's wall time, independently
                    // of the model's chosen epoch and gear ratio.
                    double rate=k?3600:43200;
                    double actual=rate*atan2(dot(hand.y,front.x),hand.y.y)/(2*M_PI);
                    float delta=float(fabs(remainder(3600.*f.clock-actual,rate)));
                    worst=std::max(worst,delta);
                }
            }
            V axis=transforms[Passage::clock].o+Z*293;
            for(V p:{axis,axis-X*2850,axis+X*2850,axis+Y*2850,axis-Y*2850}){
                V hit{};int kind=-1;
                ++eyes;
                if(buildings.blocked(lens.eye,p,hit,kind)){
                    if(hidden<3)fprintf(stderr,"Clock hidden at %.3f by %d at %.0f,%.0f,%.0f\n",
                        f.time,kind,hit.x,hit.y,hit.z);
                    ++hidden;
                }
            }
        }
    }
    printf("%d rays to clock, %d blocked. Largest time error %.4f s.\n",eyes,hidden,worst);
    return eyes>0&&!hidden&&worst<.02f;
}
// The caps and gallery of the near bridge tower should read against
// sky between the two glass buildings, including during the last rise.
// Include masts and ledges. Measure both sides in 4K landscape pixels.
static bool verifySilhouette(const Take& take,const Coast& river,const Mesh& g){
    auto points=[&](Coast::Range range,float height,bool near=false){
        vector<V> out;
        for(size_t i=range.first;i<range.end;i++){
            V p=g.v[i].p.xyz;
            if(p.y<height)continue;
            if(near&&Suspension::axis().local(p*.001f).x>0)continue;
            out.push_back(p);
        }
        return out;
    };
    auto left=points(river.riverside,81000);
    auto right=points(river.terraces,81000);
    auto cap=points(river.span,42500,true);
    if(left.empty()||right.empty()||cap.empty())return false;
    constexpr float aspect=16/9.f;
    Camera camera(take,aspect);
    float a=1,b=1;
    int frames=0;
    for(const auto& f:take.frames){
        if(f.time<71.4f)continue;
        Lens c=camera.cover(f);
        float low=2,high=-1;
        for(V p:cap){
            float x=project(p,c,aspect).x;
            low=std::min(low,x);
            high=std::max(high,x);
        }
        for(V p:left)a=std::min(a,low-project(p,c,aspect).x);
        for(V p:right)b=std::min(b,project(p,c,aspect).x-high);
        ++frames;
    }
    printf("%d frames. Narrowest tower gaps at UHD %.1f and %.1f px.\n",frames,3840*a,3840*b);
    return frames>0&&3840*a>16&&3840*b>16;
}
// Surface contact is checked against the emitted triangle strips, so
// the test also covers changes in lane width or deck tessellation.
static bool verifyPassage(const Take& take,const Crossing& crossing,Formation& swifts){
    Obstructions port;
    Mesh& g=port.mesh;
    Coast river(g);
    river.build();
    bool clear=verifySilhouette(take,river,g);
    swifts.check(g);
    vector<P> profile;
    for(auto& v:g.v){
        if(v.p.w==float(JERSEY)&&v.uv.y<0)
            profile.push_back(P{v.uv.x,v.p.y*.001f});
    }
    if(profile.size()!=Suspension::spans+1)return false;
    profile.insert(profile.begin(),P{-280,Suspension::quay});
    profile.push_back(P{280,Suspension::quay});
    int blocked=obstructions(g,profile);
    printf("%zu triangles, %d in either lane.\n",g.tri.size()/3,blocked);
    auto deck=[&](float s){
        if(s<=profile.front().x||s>=profile.back().x)return Suspension::quay;
        auto hi=std::lower_bound(profile.begin(),profile.end(),s,[](P p,float x){return p.x<x;});
        P b=*hi,a=*(hi-1);
        return mix(a.y,b.y,(s-a.x)/(b.x-a.x));
    };
    float error=0,edge=1000,gap=1000,grade=0;
    int wheels=0;
    for(auto& f:take.frames){
        float t=f.time;
        if(t<60)continue;
        auto poses=Passage::poses(t);
        auto lanes=Passage::deck(t);
        for(int i=0;i<Traffic::count;++i){
            Q q=lanes[i+1];
            if(fabsf(q.x)>Traffic::garage)continue;
            auto k=Traffic::trip(i).type;
            float a=Traffic::axle(k),r=Traffic::track(k)*.5f;
            for(float x:{a,-a})for(float z:{r,-r}){
                V m=Suspension::axis().local(poses[i].at(1000*V{x,0,z})*.001f);
                error=std::max(error,fabsf(m.y-deck(m.x)));
                grade=std::max(grade,fabsf(poses[i].x.y));
                edge=std::min(edge,4.277f-fabsf(m.z)-.167f);
                ++wheels;
            }
            for(int j=i+1;j<Traffic::count;++j){
                Q u=lanes[j+1];
                if(q.y==u.y)gap=std::min(gap,fabsf(q.x-u.x)-q.z-u.z);
            }
        }
    }
    printf("%d wheel contacts within %.4f mm. %.2f m to shoulder, %.2f m headway, %.1f%% max grade.\n",
           wheels,error*1000,edge,gap,100*grade);
    return verifyClock(take,port)&&crossing.sail(g,take)&&clear&&!blocked&&wheels>0&&error<.0001f&&edge>.8f&&gap>12&&grade<.1f;
}
int main(){
    Formation swifts;
    Crossing crossing;
    DriftCheck drifts;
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
                if(!(angle<=13&&d<=123)){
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
    if(!verifyDeparture(performance))++errors;
    if(!verifyDoor(performance))++errors;
    if(!verifyPass(performance))++errors;
    if(!verifyHall(world.set))++errors;
    swifts.check(world.set.mesh);
    int lines=0,hidden=0;
    float error=0;
    for(const Action& a:performance.frames){
        if(a.time<22.4f||a.time>34.41f)continue;
        for(Role who:{JUNE,FELIX}){
            auto& actor=a.actor[who];
            auto head=actor.skull(who);
            V child=a.eyes(ADA);
            Frame sight=head.turn(Y,actor.e.gazeX/gazeYaw).turn(X,-actor.e.gazeY/gazePitch);
            float cosine=dot(unit(sight.z),unit(child-a.eyes(who)));
            error=std::max(error,acosf(std::clamp(cosine,-1.f,1.f))/deg);
            for(float d:{-31.f,31.f}){
                int kind=0;
                V hit{};
                if(world.blocked(head.at({d,0,66}),child,a.window,hit,kind)){
                    if(hidden<4)fprintf(stderr,"%.3fs, %d to Ada blocked by %d (%.0f %.0f %.0f)\n",
                                        a.time,who,kind,hit.x,hit.y,hit.z);
                    ++hidden;
                }
                ++lines;
            }
        }
    }
    printf("%d lines to Ada, %d blocked. Largest gaze control offset %.2f degrees.\n",lines,hidden,error);
    if(hidden||lines<1400||error>3)++errors;
    for(float aspect:{16/9.f,9/16.f}){
        Camera lens(performance,aspect);
        RiverCheck river(aspect);
        SaluteCheck salute;
        int checked=0,clipped=0,hidden=0;
        for(auto& a:performance.frames){
            Lens c=lens.cover(a);
            river.frame(c,a.time,edit);
            salute.test(a,c,edit,aspect);
            crossing.gate(c,aspect,a.time);
            swifts.gate(c,aspect,a.time);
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
                drifts.frame(c,a.eyes(who),t);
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
        if(!river.ready())++errors;
        if(!salute.ready())++errors;
    }
    if(!verifyPassage(performance,crossing,swifts))++errors;
    if(!atBerth(performance))++errors;
    if(!swifts.ready())++errors;
    if(!drifts.land())++errors;
    return errors?1:0;
}
