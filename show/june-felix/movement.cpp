// Joint and near-contact review. Distances are in millimetres. These are
// diagnostics, not a substitute for looking at the hands in the final film.
#include "direction.hpp"
#include "coverage.hpp"
#include "wardrobe.hpp"
using namespace jf;

static float angle(V a,V b){return acosf(std::clamp(dot(a,b),-1.f,1.f))/deg;}
// Project both sides of the hand. An in-frame wrist can still leave
// all the fingers out of shot on “That's the idea”. On “I'll go first”
// the thumb passes closest to the face during the lift.
static void checkHand(const Take& take,int i,int side){
    const auto& a=take.at(i);
    const auto& p=a.actor[FELIX];
    auto fail=[&](const char* reason){
        throw std::runtime_error(take.id+" Felix frame "+std::to_string(i)+" "+reason);
    };
    Frame palm=Hand::plane(p,side);
    bool shrug=take.id=="10";
    if(shrug&&palm.y.y>-.39f)fail("lost the open palm");
    if(!shrug&&i>=1459&&i<=1477){
        if(palm.o.y<a.eyes(FELIX).y-120)fail("lost the hand raise");
        for(int j=0;j<4;j++)if(p.finger[0][j][3].y<palm.o.y+110)
            fail("fingers closed too early");
    }
    Mesh skin;
    float width=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334;
    Hand(skin,p,Head(FELIX,p.e),width,side).build();
    for(float aspect:{16.f/9,9.f/16}){
        Lens lens=Coverage(take,aspect).cover(a);
        Frame cam=lens.frame(),head=p.skull(FELIX);
        float scale=len(lens.eye-lens.target)/lens.width;
        auto project=[&](V v){
            V q=cam.local(v);
            return P{.5f,.5f}+P{q.x,-aspect*q.y}*scale/std::max(.1f,-q.z);
        };
        P left=project(head.at({41,0,83})),right=project(head.at({-41,0,83}));
        P lips=project(head.at({0,-64,83}));
        for(const auto& v:skin.v){
            if(dot(v.p.xyz-palm.o,palm.z)<-10)continue;
            P q=project(v.p.xyz);
            if(q.x>.97f||q.y<.06f)fail("cropped the raised hand");
            if(shrug&&(q.x<.05f||q.y>.96f))fail("cropped the shrug");
            for(P mark:{left,right,lips})if(simd_length((q-mark)*P{aspect,1})<.10f)
                fail("hand too close to the eyes or mouth");
        }
    }
}
// Inspect the final performance, including the late contact and waking
// poses. Don't measure across a cut to an absent character. A blink that
// begins or ends out of shot needn't have a full arc on screen.
static void checkActing(const Take& take,Role who){
    if(take.id=="20")return;
    const int n=int(take.frames.size());
    auto pose=[&](int i)->const Pose&{return take.frames[i].actor[who];};
    auto fail=[&](int i,const char* problem){
        throw std::runtime_error(take.id+" "+(who==JUNE?"June":"Felix")+
                                 " frame "+std::to_string(i)+" "+problem);
    };
    int start=-1;
    float peak=0;
    for(int i=0;i<n;i++){
        if(!pose(i).visible){start=-1;continue;}
        const auto& e=pose(i).e;
        if(e.blink>.08f){
            if(start<0){start=i;peak=0;}
            peak=fmaxf(peak,e.blink);
        }else if(start>=0){
            if(start>0&&pose(start-1).visible&&peak>.42f&&i-start<4)
                fail(start,"interrupted blink");
            start=-1;
        }
        if(i>0&&pose(i-1).visible){
            const auto& last=pose(i-1).e;
            if(fabsf(e.arch-last.arch)>.26f||
               (last.arch*e.arch<-.01f&&fabsf(e.arch-last.arch)>.21f))
                fail(i,"brow jumped between sides");
            P delta={e.gazeX-last.gazeX,e.gazeY-last.gazeY};
            if(simd_length(delta)>9.5f*deg)fail(i,"abrupt gaze change");
            if(i+1<n&&pose(i+1).visible){
                const auto& next=pose(i+1).e;
                if(simd_dot(delta,P{e.gazeX-next.gazeX,e.gazeY-next.gazeY})>.0006f)
                    fail(i,"one-frame gaze reversal");
            }
        }
        // These pauses have consonants on either side but no vowel key.
        if(take.id=="01"&&who==FELIX&&i>=783&&i<=790&&
           (e.blink>.1f||e.wide<.44f||e.jaw<.24f))fail(i,"lost the mock gasp");
        if(take.id=="01"&&who==JUNE&&i==1320&&e.jaw<.15f)
            fail(i,"lost the intake before Nobody");
        if(take.id=="01"&&who==FELIX&&i==2125&&pose(2074).e.smile-e.smile<.38f)
            fail(i,"smile held through the second everyone dies");
        if(take.id=="02"&&who==FELIX){
            if(i>=725&&i<=727&&(e.close<.95f||e.press<.09f))fail(i,"lost the scoff closure");
            if(i==729&&(e.close>.35f||e.jaw<.17f))fail(i,"late scoff release");
        }
        if(take.id=="10"&&who==FELIX&&i>=526&&i<=541)checkHand(take,i,1);
        if(take.id=="19"&&who==FELIX&&i>=1431&&i<=1501)checkHand(take,i,0);
        if(take.id=="13"&&who==FELIX&&i==512&&e.smile-pose(385).e.smile<.34f)
            fail(i,"no change from bridges fell to engineering");
        if(take.id=="18"&&who==JUNE&&i==686&&e.smile-pose(651).e.smile<.22f)
            fail(i,"lost the smile on good enough");
        // Measure the played direction from the final skull. Reading
        // the requested lookAt would miss a head turned too far away
        // for the eyes to follow. Exclude blinks and the turn itself.
        if(e.blink>.4f)continue;
        const auto& a=take.at(i);
        auto looking=[&](V target){
            Frame sight=pose(i).skull(who).turn(Y,e.gazeX/gazeYaw).turn(X,-e.gazeY/gazePitch);
            float error=angle(unit(sight.z),unit(target-a.eyes(who)));
            if(!std::isfinite(error)||error>3)fail(i,"lost the eyeline");
        };
        if(who==FELIX){
            if((take.id=="02"&&((i>=744&&i<=765)||(i>=946&&i<=978)))||
               (take.id=="03"&&i>=1545&&i<=1571)||(take.id=="10"&&i>=1851&&i<=1895)||
               (take.id=="13"&&((i>=711&&i<=742)||(i>=1208&&i<=1247)))||
               (take.id=="15"&&i>=1732&&i<=1751)||
               (take.id=="18"&&i>=125&&i<=158)||(take.id=="19"&&i>=1449&&i<=1477))
                looking(a.eyes(JUNE));
            if(take.id=="18"&&i>=70&&i<=100)
                looking(a.prop[LAPTOP].model.at({-86,132,-151}));
        }else if(who==JUNE){
            if((take.id=="15"&&i>=1764&&i<=1792)||(take.id=="16"&&i>=1278&&i<=1335)||
               (take.id=="18"&&((i>=672&&i<=696)||(i>=896&&i<=932))))
                looking(a.eyes(FELIX));
            if(take.id=="18"&&i>=844&&i<=868)
                looking(a.prop[LAPTOP].model.at({-122,170,-162}));
        }
    }
}

// The upper body can pass the lens and contact tests while the lower
// body turns too quickly, especially at the door and by the switch.
static void checkPivot(const Take& take,int i,Role r){
    if(take.id=="20"||(r!=JUNE&&r!=FELIX))return;
    auto& a=take.at(i-1).actor[r];auto& b=take.at(i).actor[r];
    auto hips=[](const Pose& p){return len(p.bone[THIGH_L].o-p.bone[THIGH_R].o);};
    float rate=angle(a.bone[HIPS].z,b.bone[HIPS].z)*take.fps;
    float twist=angle(b.bone[HIPS].z,b.bone[CHEST].z);
    float step=fabsf(hips(a)-hips(b));
    if(rate>300||twist>65||step>1.25f){
        fprintf(stderr,"%s %d %s pelvis %.2f deg/s, twist %.2f deg, socket width change %.3f mm\n",
                take.id.c_str(),i,r==JUNE?"June":"Felix",rate,twist,step);
        throw std::runtime_error("Review weight transfer");
    }
}
// A planted shoe can pass the contact check even if it teleports
// into the plant. Measure the change in the velocity vector, including
// turns at constant speed, on both sides of each 30 fps pose.
static void checkStride(const Take& take,int i,Role r,int foot){
    auto& p=take.at(i-1).actor[r];
    auto& q=take.at(i).actor[r];
    auto& n=take.at(i+1).actor[r];
    float length=r==FELIX?393.f:372.04f;
    float error=fabsf(len(q.bone[foot].o-q.bone[foot-1].o)-length);
    float swivel=angle(p.bone[foot].z,q.bone[foot].z);
    for(int j:{foot,foot-1}){
        V v=q.bone[j].o-p.bone[j].o;
        float change=n.visible&&i+1<int(take.frames.size())?len(n.bone[j].o-q.bone[j].o-v):0;
        if(error>.01f||swivel>24||len(v)>145||change>68){
            fprintf(stderr,"%s %d %s %s %s %.2f mm/f, change %.2f, swivel %.2f, shin error %.3f mm\n",
                    take.id.c_str(),i,r==JUNE?"June":"Felix",foot==FOOT_L?"left":"right",
                    j==foot?"ankle":"knee",len(v),change,swivel,error);
            throw std::runtime_error("Review stride");
        }
    }
}
// Check the hem and the two rows above it against a conservative
// seat profile. The shirt can touch the wood without passing through it.
// Measure at the original sample rate, including the chair slides.
static float checkSeat(const Pose& p,Role r){
    if((r!=JUNE&&r!=FELIX)||p.bone[HIPS].o.y>665)return 0;
    Frame chair=Frame{{p.seat.x,0,p.seat.y}}.turn(Y,p.seat.z);
    Mesh mesh;
    Costume suit(mesh,r,p);
    float depth=0;
    for(float t:{0.f,1/72.f,2/72.f}){
        for(int j=0;j<=34;j++){
            float angle=mix(suit.edge(t,1),tau-suit.edge(t,-1),j/34.f);
            V point=chair.local(suit.trunk(angle,t,1));
            float radial=std::max(fabsf(point.x),fabsf(point.z)*1.044f);
            if(radial<202){
                float wood=398+3*ss(92,162,radial);
                depth=fmaxf(depth,wood-point.y);
            }
        }
    }
    return depth;
}
// Walk June's actual binding from its lower edge to the neck. A reversal
// of the shoulder blend once made the last row turn down by over 10 mm.
// Project into the moving chest frame so bending at the waist is legal.
static void checkBinding(const Take& take,int i){
    const Pose& pose=take.at(i).actor[JUNE];
    if(!pose.visible)return;
    Mesh mesh;
    Costume tee(mesh,JUNE,pose);
    for(int j=-31;j<=31;j++){
        float a=j*tau/124;
        V from=tee.trunk(a,1-.0243f,0);
        for(int k=1;k<=9;k++){
            V to=tee.trunk(a,1-.0243f*(1-k/9.f),0);
            float rise=dot(tee.chest.y,to-from);
            if(!(rise>0&&rise<2.5f)){
                fprintf(stderr,"%s %d June neckline at %.3f rad row %d rises %.3f mm\n",
                        take.id.c_str(),i,a,k,rise);
                throw std::runtime_error("Fold in neckline");
            }
            from=to;
        }
    }
}
static void measure(const Take& take,int i,Role r,Lens lens){
    auto& a=take.at(i);auto& p=take.at(i-1);
    auto& h=a.actor[r];auto& o=p.actor[r];
    if(!h.visible||!o.visible)return;
    checkPivot(take,i,r);
    auto b=h.bone;auto prev=o.bone;
    float turn=angle(b[HEAD].z,prev[HEAD].z);
    float twist=angle(b[HEAD].z,b[CHEST].z);
    float rot=angle(b[HIPS].z,prev[HIPS].z);
    float d=len(a.eyes(r)-p.eyes(r));
    float speed=0,near=1e5,under=0,leg=0,slip=0,forearm[2],sole[2];
    float k=r==ADA?.68f:r==OKAFOR?1.02f:r==JUNE?1:1.06f;
    float ankle=0,kneeSpeed=0,swivel=0,bend=0,roll=0;
    auto* surface=supportSurface(take,r);
    float extent=lens.width/len(lens.target-lens.eye);
    Frame cam=lens.frame();
    for(int side:{0,1}){
        int W=side?WRIST_R:WRIST_L,B=side?FOOT_R:FOOT_L;
        if(surface)checkStride(take,i,r,B);
        auto foot=b[B];auto knee=b[B-1];
        ankle=std::max(ankle,len(foot.o-prev[B].o));
        kneeSpeed=std::max(kneeSpeed,len(knee.o-prev[B-1].o));
        swivel=std::max(swivel,angle(foot.z,prev[B].z));
        leg=std::max(leg,len(foot.o-knee.o)/k);
        auto fp=foot.at({0,-ankleHeight(r),34*k});
        auto gap=[&](Frame shoe){return surface?surface->gap(shoe,side):-contactHeight(shoe,r);};
        sole[side]=gap(foot);
        if(sole[side]<1&&gap(prev[B])<1)
            slip=std::max(slip,len(fp-prev[B].at({0,-ankleHeight(r),34*k})));
        forearm[side]=len(b[W].o-b[W-1].o)/k;
        bend=std::max(bend,angle(b[W].z,unit(b[W].o-b[W-1].o)));
        roll=std::max({roll,angle(b[W].y,prev[W].y),angle(b[W].z,prev[W].z)});
        for(int n=0;n<5;n++)for(int seg=0;seg<4;seg++){
            auto q=h.finger[side][n][seg];V pos=q.xyz;
            speed=std::max(speed,len(pos-o.finger[side][n][seg].xyz));
            auto v=cam.local(pos);
            if(-v.z<=0||fabsf(v.x)>-.56f*extent*v.z||fabsf(v.y)>-.36f*extent*v.z)continue;
            if(fabsf(pos.x)<548&&fabsf(pos.z)<387&&pos.y>=570)
                under=std::max(under,630+q.w-pos.y);
            for(auto prop:{TUMBLER,MUG,MUG2,CARTON}){
                if(!a.prop[prop].visible)continue;
                auto point=a.prop[prop].model.local(pos);
                float radius=prop==CARTON?51:prop==TUMBLER?36:40;
                float height=prop==CARTON?110:prop==TUMBLER?115:100;
                if(point.y>0&&point.y<height)near=std::min(near,hypotf(point.x,point.z)-radius-q.w);
            }
        }
    }
    if(surface&&(std::min(sole[0],sole[1])<-.3f||slip>.1f||
       (b[HIPS].o.y>501&&std::min(sole[0],sole[1])>1))){
        fprintf(stderr,"%s %d %s sole gaps %.3f %.3f mm, planted motion %.3f mm\n",
                take.id.c_str(),i,r==JUNE?"June":"Felix",sole[0],sole[1],slip);
        throw std::runtime_error("Review shoe contact");
    }
    printf("%s,%d,%d,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f\n",
        take.id.c_str(),i,int(r),d,turn,rot,twist,speed,fabsf(h.e.jaw-o.e.jaw),
        hypotf(h.e.gazeX-o.e.gazeX,h.e.gazeY-o.e.gazeY),forearm[0],forearm[1],sole[0],sole[1],under,leg,near,slip,ankle,kneeSpeed,swivel,bend,roll,checkSeat(h,r));
}
int main(int argc,char** argv){
    try{
        printf("id,frame,role,move,turn,hip,twist,hand,jaw,gaze,arm1,arm2,footL,footR,under,leg,near,slip,ankle,knee,swivel,wristBend,wristStep,seat\n");
        for(int t=1;t<argc;t++){
            Take take(argv[t]);rehearse(take);
            for(Role who:{JUNE,FELIX})checkActing(take,who);
            Coverage cam(take,16.f/9);
            for(int i=0;i<int(take.frames.size());i++)checkBinding(take,i);
            for(int i=1;i<int(take.frames.size());i++){
                auto lens=cam.cover(take.at(i));
                for(int j=0;j<4;j++)measure(take,i,Role(j),lens);
            }
        }
    }catch(const std::exception& e){fprintf(stderr,"movement: %s\n",e.what());return 1;}
}
