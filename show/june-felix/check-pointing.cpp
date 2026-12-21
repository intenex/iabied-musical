// The fingertip, the target and the camera must agree on each jab.
// Use the actual folded fingers and the dressed arm after all IK passes.
#include "sequence.hpp"
using namespace jf;
namespace {
struct Measure {
    float worstAim=0,worstBend=0,edge=1,span=1,lipRoom=1e4f;
    int samples=0;
    void sample(const Action& a,const Lens& lens,float aspect,Mesh& mesh){
        const auto& felix=a.actor[FELIX];
        const auto& index=felix.finger[0][0];
        V tip=index[3].xyz;
        V target=a.actor[JUNE].skull(JUNE).at({0,-26,44});
        V ray=unit(tip-index[0].xyz);
        V aim=target-tip;
        auto b=felix.bone+UPPER_L;
        V wrist=b[2].o;
        float fold=len(tip-wrist)-len(felix.finger[0][1][3].xyz-wrist);
        if(!felix.visible||!a.actor[JUNE].visible||fold<65||dot(aim,ray)<=0)
            throw std::runtime_error("Lost the pointing pose");
        worstAim=fmaxf(worstAim,len(aim-ray*dot(aim,ray)));
        float bend=dot(unit(wrist-b[1].o),Hand::plane(felix,0).x);
        worstBend=fmaxf(worstBend,asinf(fabsf(std::clamp(bend,-1.f,1.f)))/deg);

        Frame camera=lens.frame();
        auto screen=[&](V p){
            V q=camera.local(p);
            if(q.z>=0)throw std::runtime_error("Point behind camera");
            float scale=len(lens.eye-lens.target)/(-q.z*lens.width);
            return P{.5f,.5f}+P{q.x,-aspect*q.y}*scale;
        };
        P point=screen(tip);
        edge=std::min({edge,point.x,1-point.x,point.y,1-point.y});
        span=fminf(span,simd_length((point-screen(index[0].xyz))*P{aspect,1}));

        // Project onto a plane through his lips, in millimetres.
        // Checking just the fingertip can miss the heel of his palm.
        mesh.reset();
        Costume shirt(mesh,FELIX,felix);
        shirt.limb(b[0].o,b[1].o,wrist,1,true);
        Hand(mesh,felix,shirt.face,shirt.w,0).build(&shirt.fit);
        auto& face=shirt.face;
        auto lip=[&](bool upper){
            V skin=face.skin(0,face.mouthY+(upper?2.7f:-2.7f),false,upper).p.xyz;
            return felix.skull(FELIX).at(face.fitted(skin));
        };
        V line=mix(lip(false),lip(true),.5f)-lens.eye;
        float depth=len(line);
        Frame eye=Frame::look(lens.eye,line);
        for(auto& v:mesh.v){
            V q=eye.local(v.p.xyz);
            if(q.z>0&&q.z<depth)
                lipRoom=fminf(lipRoom,simd_length(q.xy)*depth/q.z);
        }
        ++samples;
    }
};
bool examine(const string& id){
    Take t(id);
    Book::prepare(t);
    bool warning=id=="16";
    int first=warning?886:550,last=warning?949:571;
    auto push=[&](int i){
        const auto& a=t.at(i);
        const auto& p=a.actor[FELIX];
        V shoulder=p.bone[UPPER_L].o;
        V face=a.actor[JUNE].skull(JUNE).at({0,-26,44});
        return dot(p.finger[0][0][3].xyz-shoulder,unit(face-shoulder));
    };
    bool ok=warning?
        push(889)>push(885)+13&&push(889)>push(909)+9&&
        push(918)>push(909)+18&&push(918)>push(942)+9:
        push(557)>push(550)+14&&push(557)>push(575)+33;
    if(!ok)fprintf(stderr,"%s lost an emphasis or the release\n",id.c_str());
    Mesh mesh;
    for(float aspect:{16.f/9,9.f/16}){
        Coverage camera(t,aspect);
        Measure m;
        for(int i=first;i<=last;i++)
            m.sample(t.at(i),camera.cover(t.at(i)),aspect,mesh);
        printf("%s,%s,%d,%.3f,%.3f,%.4f,%.4f,%.3f\n",id.c_str(),aspect>1?"landscape":"portrait",
               m.samples,m.worstAim,m.worstBend,m.edge,m.span,m.lipRoom);
        ok&=m.worstAim<40&&m.worstBend<19&&m.edge>.07f&&m.span>.049f&&m.lipRoom>50;
    }
    return ok;
}
}
int main(){
    try{
        puts("id,view,frames,miss_mm,lateral_deg,edge_margin,index_screen_height,lip_clearance_mm");
        bool ok=examine("08");
        return examine("16")&&ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-pointing: %s\n",e.what());
        return 1;
    }
}
