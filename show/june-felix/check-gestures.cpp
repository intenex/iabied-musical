// Check the final pose, after easing, IK and transitions. Run from the
// repository root. Optional book IDs limit the selection. Distances in mm.
#include "sequence.hpp"
#include <filesystem>
using namespace jf;

namespace {
struct Contact {
    float least=1e4f;
    int at=-1,side=-1,count=0;
    void sample(int frame,int hand,float gap){
        if(!std::isfinite(gap))throw std::runtime_error("Invalid distance");
        if(gap<least){least=gap;at=frame;side=hand;}
        if(gap<1)count++;
    }
    bool check(const string& id,const char* label,float allowance,int minimum=0)const{
        if(at>=0)printf("%s,%s,%d,%d,%.3f,%d\n",id.c_str(),label,at,side,least,count);
        if(least>=-allowance&&count>=minimum)return true;
        fprintf(stderr,"%s  %s  %.3f mm at %d hand %d, %d close samples\n",
                id.c_str(),label,least,at,side,count);
        return false;
    }
};

// Signed clearance of a point on the skin to the base, tapered glaze
// and rolled rim. The loop of the handle uses the same six control points
// as Props::mug, with the finger side of the curve sampled separately.
float cupDistance(V p){
    float y=std::clamp(p.y,11.f,95.f);
    float d=hypotf(p.x,p.z)-(39.f+1.7f*(y-11)/84);
    if(p.y<11)d=fmaxf(d+.57f*fmaxf(0,6-p.y),-p.y);
    if(p.y>95)d=fmaxf(d+.174f*(p.y-95),p.y-100);
    if(p.x>=-34||fabsf(p.z)>18)return d;
    static const auto loop=[]{
        vector<Q> controls={Q{-38,79,0,10},Q{-59,81,0,7},Q{-70,71,0,6.7f},
                            Q{-72,53,0,6.5f},Q{-62,33,0,6.8f},Q{-36,24,0,9}};
        std::array<Q,31> path;
        for(int j=0;j<=30;j++)path[j]=spline(controls,j/30.f);
        return path;
    }();
    for(int j=0;j<30;j++){
        V v=p-loop[j].xyz,axis=loop[j+1].xyz-loop[j].xyz;
        float t=sat(dot(v,axis)/dot(axis,axis));
        d=fminf(d,len(v-axis*t)-mix(loop[j].w,loop[j+1].w,t));
    }
    return d;
}

void grip(Mesh& mesh,const Pose& p,Role role,int side,int i,const Frame& item,Contact& check){
    mesh.reset();
    float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
    Hand(mesh,p,Head(role,p.e),scale,side).build();
    float least=1e4f;
    for(const auto& v:mesh.v){
        V local=item.local(v.p.xyz);
        if(role==JUNE){
            V q=simd_abs(local-V{0,110,0})-V{179,109,139};
            least=fminf(least,len(simd_max(q,V{}))+fminf(0,simd_reduce_max(q))-1);
        }else least=fminf(least,cupDistance(local));
    }
    check.sample(i,side,least);
}

// Test the moving finger segments, including the midpoint between
// successive joints. The cloth and fingertip envelopes are approximate.
float between(const Pose& p){
    float least=1e4f;
    for(auto& l:p.finger[0])for(auto& r:p.finger[1]){
        for(int j=0;j<=6;j++)for(int k=0;k<=6;k++){
            Q a=j%2?.5f*(l[j/2]+l[j/2+1]):l[j/2];
            Q b=k%2?.5f*(r[k/2]+r[k/2+1]):r[k/2];
            least=fminf(least,len(a.xyz-b.xyz)-a.w-b.w);
        }
    }
    return least;
}
float thigh(const Hand& hand,const Pose& p,int side,float scale){
    float least=1e4f;
    for(int k:{THIGH_L,THIGH_R}){
        V origin=p.bone[k].o,axis=p.bone[k+1].o-origin;
        auto probe=[&](V pt,float radius){
            float t=sat(dot(pt-origin,axis)/dot(axis,axis));
            float cloth=scale*.981f*(78-24*ss(0,1,t)-7.15f*ss(.47f,.03f,t));
            least=fminf(least,len(pt-origin-t*axis)-cloth-radius);
        };
        probe(hand.wrist.o,24*scale);
        probe(mix(hand.wrist.o,hand.center,.55f),22*scale);
        for(auto& finger:p.finger[side])for(auto& q:finger)probe(q.xyz,q.w);
    }
    return least;
}

// Compare the posed skin and the fingers looking down the head's Z
// axis. The fingertip can slide on the closed lid while the longer
// fingers pass much closer to the slope of the nose. Measure both.
void eyeContact(Mesh& mesh,const Pose& p,int i,int side,Contact& lid,Contact& cheek){
    Head h(FELIX,p.e,p.convergence);
    h.tissue=p.tissue;
    Frame head=p.skull(FELIX);
    float size=len(head.x);
    // SupportPatch looks down Y. Centre the patch on this cheek,
    // extending from the eyelid to the side of the nose.
    // SupportPatch maps X to the middle column and Z to row 1.45 Z − 27.
    constexpr float middle=SupportPatch::n/2,grid=1.45f;
    constexpr float offset=(middle+27)/grid;
    auto draw=[&](SupportPatch& patch,bool hand){
        for(auto& vert:mesh.v){
            V q=vert.p.xyz;
            if(hand)q=head.local(q)/sq(size);
            vert.p.xyz=V{q.x+(side?31.f:-31.f),q.z,q.y+18.f+offset};
        }
        auto at=[&](size_t k){return mesh.v[mesh.tri[k]].p.xyz;};
        for(size_t k=0;k<mesh.tri.size();k+=3)patch.triangle(at(k),at(k+1),at(k+2));
    };
    SupportPatch face(1);
    mesh.reset();
    h.shell(mesh);
    h.fit(mesh);
    draw(face,false);
    float width=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
    for(bool index:{false,true}){
        SupportPatch pad(-1);
        mesh.reset();
        Hand hand(mesh,p,h,width,side);
        if(index)hand.finger(0);
        else hand.build();
        draw(pad,true);
        float gap=1000;
        for(int k=0;k<SupportPatch::n*SupportPatch::n;k++){
            if(index){
                float x=(k%SupportPatch::n-middle)/grid;
                float y=(k/SupportPatch::n-middle)/grid-18;
                if(sq(x/17)+sq(y/13)>1)continue;
            }
            gap=fminf(gap,-size*(face.height[k]+pad.height[k]));
        }
        if(gap<1&&p.e.blink<.98f)throw std::runtime_error("Hand arrived before blink");
        (index?lid:cheek).sample(i,side,gap);
    }
}

// At a release the hand can clear the prop in every frame yet snap
// sideways on the very first free pose. Measure the change of the 3D
// step vector over the neighbouring exposures, in mm per frame squared.
bool wristArc(Take& take,Role role,int joint,int centre,float limit){
    if(centre<5||centre+5>=int(take.frames.size()))return false;
    auto point=[&](int i){
        const auto& p=take.frames[i].actor[role];
        if(!p.visible)throw std::runtime_error("Missing wrist in "+take.id);
        return p.bone[joint].o;
    };
    for(int i=centre-4;i<=centre+4;++i){
        float change=len(point(i+1)+point(i-1)-2*point(i));
        if(!(change<=limit)){
            fprintf(stderr,"%s  wrist step changed by %.2f mm at %d (limit %.2f)\n",
                    take.id.c_str(),change,i,limit);
            return false;
        }
    }
    return true;
}

// Follow the skin at 240 Hz. The free end of the rocker is highest
// after the click, just where the withdrawing hand passes the plate.
bool switchContact(const Take& take){
    const bool off=take.id=="10";
    const float click=off?44.75f:4.12f;
    Mesh hand;
    vector<V> prev;
    float lastLamp=0;
    Contact rocker,plate;
    const Frame wall=wallSwitch(.5f);
    auto box=[](V point,V size,float radius){
        V d=simd_abs(point)-size*.5f+vec(radius);
        return len(simd_max(d,V{}))+fminf(0,simd_reduce_max(d))-radius;
    };
    int pushed=0;
    for(int i=0;i<int(take.frames.size());i++){
        const auto& a=take.at(i);
        if(fabsf(a.time-click)>.42f)continue;
        const auto& p=a.actor[JUNE];
        if(!p.visible)throw std::runtime_error("Missing hand at light switch");
        hand.reset();
        float size=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
        Hand(hand,p,Head(JUNE,p.e),size,1).build();
        if(!prev.empty()&&prev.size()!=hand.v.size())throw std::runtime_error("Hand topology changed");
        float key=1e4f,trim=1e4f;
        for(int step=prev.empty()?8:1;step<=8;step++){
            float t=step/8.f;
            Frame face=wallSwitch(mix(lastLamp,a.lamp,t));
            float gap=1e4f;
            for(size_t j=0;j<hand.v.size();j++){
                V w=hand.v[j].p.xyz;
                if(step<8)w=mix(prev[j],w,t);
                V q=face.local(w),r=wall.local(w);
                gap=fminf(gap,box(q,V{38,61,12},4));
                gap=fminf(gap,box(q-V{0,22,6.4f},V{14,2,1},0));
                trim=fminf(trim,box(r+V{0,0,7},V{43,66,5},1));
                trim=fminf(trim,box(r+V{0,0,16},V{92,148,17},7));
            }
            key=fminf(key,gap);
            if(step==8&&a.lamp>.01f&&a.lamp<.99f){
                V tip=face.local(p.finger[1][0][3].xyz);
                if(gap>.1f||fabsf(tip.x)>1||fabsf(tip.y-(off?-14.f:14.f))>1)
                    throw std::runtime_error("Index missed moving rocker in "+take.id+" at "+std::to_string(i));
                pushed++;
            }
        }
        rocker.sample(i,1,key);
        plate.sample(i,1,trim);
        prev.resize(hand.v.size());
        for(size_t j=0;j<prev.size();j++)prev[j]=hand.v[j].p.xyz;
        lastLamp=a.lamp;
    }
    return pushed>=4&&rocker.check(take.id,"light switch",.26f,4)&&plate.check(take.id,"wall plate",0);
}

bool braceAndRelease(Take& take){
    const auto& id=take.id;
    auto brace=[&](int i){return wristArc(take,FELIX,WRIST_R,i,16);};
    if(id=="07")return brace(1237);
    if(id=="09")return brace(312)&&brace(647);
    if(id=="12")return brace(239)&&brace(1402);
    if(id=="13")return brace(2062);
    if(id=="14")return wristArc(take,JUNE,WRIST_L,42,23)&&brace(569);
    if(id=="04~real-case")return brace(152)&&brace(383);
    if(id=="11~balance")return brace(374);
    if(id=="17~china")return brace(135)&&brace(432);
    return true;
}

// Measure the complete change of orientation of the palm. Looking
// along only one axis misses the roll when the hand turns and bends
// at the same time. Evaluate the actual knuckle plane, after posing.
struct Turn {
    struct Step { V angle{}; int at=-1; } last[2][2];
    float largest=0,backtrack=0;
    int frame=-1,actor=-1,hand=-1;
    int intervals=0,opposite=0;
    int reverseFrame=-1,reverseActor=-1,reverseHand=-1;
    void sample(const Take& take,const Hand& h,int at,Role who,int side){
        // A mirrored grip can hold perfectly still through a whole shot.
        // Check the index side of the posed knuckles even on the first frame.
        if(h.thumb!=(side?1:-1)){
            if(!opposite)
                fprintf(stderr,"%s  mirrored palm at %d, %s %s\n",take.id.c_str(),
                        at,who==JUNE?"June":"Felix",side?"right":"left");
            ++opposite;
        }
        if(!at||!take.frames[at-1].actor[who].visible)return;
        Frame a=Hand::plane(take.frames[at-1].actor[who],side),b=h.palm;
        float trace=dot(a.x,b.x)+dot(a.y,b.y)+dot(a.z,b.z);
        float angle=acosf(std::clamp(.5f*(trace-1),-1.f,1.f))/deg;
        if(!std::isfinite(angle))throw std::runtime_error("Invalid palm orientation");
        intervals++;
        if(angle>largest){
            largest=angle;frame=at;actor=who;hand=side;
        }

        // Two small turns can still make a snap if the second undoes
        // the first. Project the smaller rotation onto the reverse axis
        // of the larger one. A change of axis alone is not a reversal.
        V axis=cross(a.x,b.x)+cross(a.y,b.y)+cross(a.z,b.z);
        V step=axis*(angle/fmaxf(1e-6f,len(axis)));
        auto& prev=last[who][side];
        if(prev.at==at-1){
            float amount=-dot(prev.angle,step)/std::max({.001f,len(prev.angle),len(step)});
            if(amount>backtrack){
                backtrack=amount;reverseFrame=prev.at;reverseActor=who;reverseHand=side;
            }
        }
        prev={step,at};
    }
    bool check(const string& id)const{
        fprintf(stderr,"%s  %d palm intervals, peak %.3f degrees at %d, %s %s\n",
            id.c_str(),intervals,largest,frame,actor==JUNE?"June":"Felix",hand?"right":"left");
        if(backtrack>2)
            fprintf(stderr,"%s  palm reversed %.3f degrees at %d, %s %s\n",
                id.c_str(),backtrack,reverseFrame,reverseActor==JUNE?"June":"Felix",reverseHand?"right":"left");
        return largest<=12.f&&backtrack<=2.f&&!opposite;
    }
};

// Four consecutive poses distinguish a fast, smooth sweep from a
// one-frame finger correction. A pad can stay on a cup while the
// knuckle behind it snaps. Test each joint in world space, so a cut
// or a zoom cannot register as a change in the hand's motion.
struct FingerMotion {
    float peak=0;
    int frame=-1,actor=-1,hand=-1,digit=-1,joint=-1;
    int windows=0;
    void sample(const Take& take,int i,Role who,int side){
        if(i<3)return;
        const auto& frames=take.frames;
        for(int j=i-3;j<=i;j++)if(!frames[j].actor[who].visible)return;
        windows++;
        for(int d=0;d<5;d++)for(int k=0;k<4;k++){
            auto point=[&](int n){return frames[n].actor[who].finger[side][d][k].xyz;};
            V before=point(i-2)-point(i-3),during=point(i-1)-point(i-2),after=point(i)-point(i-1);
            float jerk=len((after-during)-(during-before));
            if(!std::isfinite(jerk))throw std::runtime_error("Invalid finger position");
            if(digit<0||jerk>peak){
                peak=jerk;frame=i-2;actor=who;hand=side;digit=d;joint=k;
            }
        }
    }
    bool check(const string& id)const{
        if(!windows)return true;
        static const char* names[]={"index","middle","ring","little","thumb"};
        fprintf(stderr,"%s  %d four-frame hand samples, peak %.3f mm/frame^3 at %d, %s %s %s joint %d\n",
                id.c_str(),windows,peak,frame,actor==JUNE?"June":"Felix",hand?"right":"left",names[digit],joint);
        // Tighter limits on the dessert stop and kettle pickup, where
        // a moving prop and a slowing hand must meet without a jolt.
        return peak<=(id=="05"?9.f:id=="15"?13.f:20.f);
    }
};

// The left hand can clear a vessel at both exposures and still
// catch the rim in between. Sweep the posed mesh against the moving
// cup at 240 Hz, including the side of the thumb and the webbing.
bool pastRim(const Take& take,Mesh& skin,int from,int through,float allowance=0,Role role=FELIX){
    const bool mug=role==JUNE||take.id=="16";
    vector<V> prior;
    Frame start{};
    float nearest=1000,when=0;
    int held=0;
    for(int i=from;i<=through;i++){
        const auto& a=take.frames.at(i);
        const auto& item=a.prop[role==JUNE?MUG2:mug?MUG:TUMBLER];
        const auto& p=a.actor[role];
        if(!item.visible||!p.visible)return false;
        float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
        skin.reset();
        Hand hand(skin,p,Head(role,p.e),scale,0);
        hand.build();
        if(!prior.empty()){
            if(prior.size()!=skin.v.size())return false;
            float first=100,second=100;
            for(int k=1;k<=8;k++){
                float u=k/8.f;
                Frame model=shortTurn(start,item.model,u);
                for(size_t j=0;j<prior.size();j++){
                    V q=model.local(mix(prior[j],skin.v[j].p.xyz,u));
                    float gap;
                    if(mug)gap=cupDistance(q);
                    else{
                        float side=hypotf(q.x,q.z)-33.5f-5*q.y/115;
                        float cap=fmaxf(q.y-115,-q.y);
                        gap=fminf(0,fmaxf(side,cap))+hypotf(fmaxf(0,side),fmaxf(0,cap));
                    }
                    if(!std::isfinite(gap))return false;
                    if(gap<nearest){nearest=gap;when=i-1+u;}
                    if(role==JUNE&&k==8&&j>=hand.digitBase[0]&&j<hand.digitBase[2]){
                        auto& pad=j<hand.digitBase[1]?first:second;
                        pad=fminf(pad,gap);
                    }
                }
            }
            if(first<.8f&&second<.8f)held++;
        }
        prior.resize(skin.v.size());
        for(size_t j=0;j<prior.size();j++)prior[j]=skin.v[j].p.xyz;
        start=item.model;
    }
    fprintf(stderr,"%s  %s left hand past %s at 240 Hz, %.3f mm clear at %.3f\n",
        take.id.c_str(),role==JUNE?"June":"Felix",mug?"cup":"glass",nearest,when);
    if(role==JUNE&&held<(through-from)/2){
        fprintf(stderr,"%s  lost June's grip, both pads near the glaze for only %d frames\n",
                take.id.c_str(),held);
        return false;
    }
    return nearest>=-allowance;
}

bool examine(const string& id){
    Take take(id);rehearse(take);
    Mesh mesh;
    Contact lap[2],hands[2],chin,lid,cheek,carton[2],mug[2];
    Turn turn;
    FingerMotion fingers;
    const bool rub=id=="16"||id=="17";
    for(int i=0;i<int(take.frames.size());i++){
        auto& a=take.frames[i];
        for(Role role:{JUNE,FELIX}){
            const auto& p=a.actor[role];
            if(!p.visible)continue;
            const auto& b=p.bone;
            float scale=role==JUNE?1.f:1.06f;
            if(len(b[WRIST_L].o-b[WRIST_R].o)<348)
                hands[role].sample(i,-1,between(p));
            for(int s:{0,1}){
                Hand h(mesh,p,Head(role,p.e),scale,s);
                turn.sample(take,h,i,role,s);
                fingers.sample(take,i,role,s);
                lap[role].sample(i,s,thigh(h,p,s,scale));
                if(role==JUNE&&(id=="00"||id=="01")&&a.time<30&&a.prop[BOX].visible)
                    grip(mesh,p,role,s,i,a.prop[BOX].model,carton[s]);
                if(role==FELIX&&id.starts_with("16")&&a.prop[MUG].visible&&
                    len(h.wrist.o-a.prop[MUG].model.o)<275)
                    grip(mesh,p,role,s,i,a.prop[MUG].model,mug[s]);
            }
            if(rub&&role==FELIX){
                float t=a.time-(id=="16"?44.13f:0);
                if(t>=.6f&&t<=1.92f)eyeContact(mesh,p,i,id=="17",lid,cheek);
            }
            if(role==FELIX&&b[HIPS].o.y<565){
                Frame head=p.skull(FELIX);
                V base=head.local(p.finger[1][1][1].xyz)/dot(head.x,head.x);
                if(len(base-V{0,-112,50})<67&&head.local(b[WRIST_R].o).y<-100)
                    chin.sample(i,1,chinGap(p,mesh));
            }
        }
    }
    bool ok=braceAndRelease(take);
    ok&=turn.check(id);
    ok&=fingers.check(id);
    // Other conversations also bring the open hand past the glass.
    // Test the skin as he gestures, even when there is no pickup.
    if(id=="01"){
        ok&=pastRim(take,mesh,1035,1071);
        ok&=pastRim(take,mesh,1567,1631);
        ok&=pastRim(take,mesh,1908,2058);
    }
    if(id=="02"){
        ok&=pastRim(take,mesh,1082,1116);
        ok&=pastRim(take,mesh,1294,1334);
    }
    if(id=="04")ok&=pastRim(take,mesh,1490,int(take.frames.size())-1);
    if(id=="10")ok&=pastRim(take,mesh,1484,1630);
    if(id=="11"||id=="11~balance")ok&=pastRim(take,mesh,455,id=="11"?657:int(take.frames.size())-1);
    if(id=="11")ok&=pastRim(take,mesh,1420,1487);
    if(id=="15")ok&=pastRim(take,mesh,1065,1116);
    if(id=="19")ok&=pastRim(take,mesh,1114,1212);
    // Sample the whole lift off the rim, including both sides of
    // the hold. A passing hand with no actual grip must fail too.
    auto teal=[&](int from,int through){return pastRim(take,mesh,from,through,.15f,JUNE);};
    if(id=="07"||id=="12"||id=="17"||id=="19")ok&=teal(0,148);
    if(id=="10")ok&=teal(0,138);
    if(id=="16"){ok&=teal(1206,1304);ok&=teal(1360,1459);}
    if(id=="17"){ok&=teal(323,552);ok&=teal(782,876);}
    if(id=="19")ok&=teal(1206,1459);
    if(id=="16"){
        // Use the same compression allowance as the 30 Hz grip test
        // while he touches the mug, then require a clean pass.
        for(int i:{173,1020,1188})ok&=pastRim(take,mesh,i-18,i+18,.6f);
        ok&=pastRim(take,mesh,1513,1593);
    }
    if(id=="10"||id=="13")ok&=switchContact(take);
    ok&=hands[JUNE].check(id,"June hands",.25f);
    ok&=hands[FELIX].check(id,"Felix hands",.25f);
    ok&=lap[JUNE].check(id,"June lap",2);
    ok&=lap[FELIX].check(id,"Felix lap",2);
    ok&=chin.check(id,"chin",.6f,id=="12"?100:0);
    if(rub){
        ok&=lid.check(id,"index at eyelid",.25f,8);
        ok&=cheek.check(id,"hand at cheek",.25f,12);
    }
    for(int s:{0,1}){
        ok&=carton[s].check(id,"box",.72f,id=="00"?300:id=="01"?800:0);
        ok&=mug[s].check(id,"cup",.6f,id=="16"?(s?1600:320):0);
    }
    return ok;
}
}

int main(int argc,char** argv){
    try{
        puts("scene,contact,frame,hand,least_mm,close_frames");
        bool ok=true;
        if(argc==1){
            namespace fs=std::filesystem;
            vector<string> ids;
            for(const auto& file:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
                auto stem=file.path().stem().string();
                if(file.is_regular_file()&&stem.starts_with("book-")&&file.path().extension()==".pose")
                    ids.push_back(stem.substr(5));
            }
            if(ids.empty())throw std::runtime_error("No book poses. Run motion.mts first.");
            std::sort(ids.begin(),ids.end());
            for(const auto& id:ids)ok&=examine(id);
        }else for(int k=1;k<argc;k++)ok&=examine(argv[k]);
        return ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-gestures: %s\n",e.what());
        return 1;
    }
}
