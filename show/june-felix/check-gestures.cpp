// Check the final pose, after easing, IK and transitions. Run from the
// repository root with one or more book IDs. All distances in millimetres.
#include "sequence.hpp"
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

bool examine(const string& id){
    Take take(id);rehearse(take);
    Mesh mesh;
    Contact lap[2],hands[2],chin,lid,cheek,carton[2],mug[2];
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
            for(auto id:{"00","01","04","07","09","10","12","13","14","15","16","17","19",
                         "04~real-case","11~balance","17~china"})
                ok&=examine(id);
        }else for(int k=1;k<argc;k++)ok&=examine(argv[k]);
        return ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-gestures: %s\n",e.what());
        return 1;
    }
}
