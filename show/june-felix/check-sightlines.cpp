// Trace sight lines from both cameras to the split and the cushions
// of the deformed lips. The whole sleeve and hand can cover a word
// even when the approximate wrist and palm centres miss the mouth.
#include "sequence.hpp"
#include <filesystem>
using namespace jf;

namespace {
struct LipRays {
    Frame axis;
    float depth=0;
    std::array<V,19> samples;
    unsigned covered=0;
    float nearest=0;
    bool make(const Pose& pose,Role r,const Lens& lens,float aspect){
        auto head=pose.skull(r);
        Head h(r,pose.e,pose.convergence);h.tissue=pose.tissue;
        auto lip=[&](int i,bool upper){
            float theta=Head::lipAngle(Head::commissureSpans/2+i*15);
            return head.at(h.fitted(h.skin(theta,h.mouthY+(upper?2.7f:-2.7f),false,upper).p.xyz));
        };
        V focus=.5f*(lip(0,false)+lip(0,true));
        V ray=focus-lens.eye;
        axis=Frame::look(lens.eye,ray);depth=len(ray);
        V t=lens.frame().local(focus);
        float scale=len(lens.eye-lens.target)/lens.width;
        if(t.z>-20||fabsf(t.x*scale)>-.5f*t.z||fabsf(t.y*aspect*scale)>-.5f*t.z)return false;
        int k=0;
        samples[k++]=focus;
        for(int i=-4;i<=4;i++)for(int upper=0;upper<=1;upper++)samples[k++]=lip(i,upper);
        return true;
    }
    // Reject distant arms in the camera's transverse plane. Leave
    // room for the sleeve cap, folds, fingertips and both lip corners.
    bool nearArm(const Pose& p,int side)const{
        auto b=p.bone+(side?UPPER_R:UPPER_L);
        auto along=[&](V u,V v,float limit){
            V a=axis.local(u),d=axis.local(v)-a;
            if(fminf(a.z,a.z+d.z)>depth+limit||fmaxf(a.z,a.z+d.z)<-limit)return false;
            V m=a+d*sat(-simd_dot(a.xy,d.xy)/fmaxf(.01f,simd_dot(d.xy,d.xy)));
            return simd_dot(m.xy,m.xy)<sq(limit);
        };
        if(along(b[0].o,b[1].o,149)||along(b[1].o,b[2].o,141))return true;
        for(auto& digit:p.finger[side]){
            V a=b[2].o;
            for(auto& q:digit){
                if(along(a,q.xyz,91))return true;
                a=q.xyz;
            }
        }
        return false;
    }
    void test(const Mesh& mesh){
        // Project in the plane at the lip centre. Keep the exact ray
        // intersection for depth so a far shoulder cannot hide a word.
        float best=1e6f;
        for(const auto& a:mesh.v){
            V v=axis.local(a.p.xyz);
            if(v.z>depth+12||v.z<1)continue;
            P q=v.xy*(depth/v.z);
            best=fminf(best,simd_dot(q,q));
        }
        nearest=sqrtf(best);
        if(best>sq(65))return;
        for(size_t k=0;k<mesh.tri.size();k+=3){
            V a=mesh.v[mesh.tri[k]].p.xyz,b=mesh.v[mesh.tri[k+1]].p.xyz,c=mesh.v[mesh.tri[k+2]].p.xyz;
            V q=axis.local(a);
            if(q.z>depth+38||q.z<-30||simd_dot(q.xy,q.xy)>sq(76))continue;
            V u=b-a,v=c-a,n=cross(u,v),p=a-axis.o;
            float plane=dot(p,n);
            for(size_t j=0;j<samples.size();j++){
                if(covered&(1u<<j))continue;
                V d=samples[j]-axis.o;
                float den=dot(d,n);
                if(fabsf(den)<.0001f)continue;
                float hit=plane/den;
                if(hit<.0001f||hit>=1)continue;
                V h=cross(p,d);
                float x=dot(h,v)/den,y=-dot(h,u)/den;
                if(x>=0&&y>=0&&x+y<=1)covered|=1u<<j;
            }
        }
    }
};
void run(const string& id){
    Take take(id);Book::prepare(take);
    Coverage cameras[2]={Coverage(take,16.f/9),Coverage(take,9.f/16)};
    Mesh mesh;
    int faces=0,blocks=0,arms=0;
    for(int i=0;i<int(take.frames.size());i++){
        const auto& a=take.at(i);
        for(int tall:{0,1}){
            auto& camera=cameras[tall];
            auto sh=camera.shot(a);
            auto lens=camera.cover(a);
            for(Role r:{JUNE,FELIX}){
                if(!a.actor[r].visible)continue;
                // Mirror report.py's selection of featured faces.
                if(sh.kind>=SINGLE&&sh.lead!=r)continue;
                if(r==JUNE&&sh.kind<SINGLE&&(id=="00"||(id=="10"&&sh.start<33)))continue;
                LipRays test;
                if(!test.make(a.actor[r],r,lens,camera.aspect))continue;
                ++faces;
                bool recorded=false;
                for(Role from:{JUNE,FELIX,OKAFOR,ADA})for(int side:{0,1}){
                    const auto& p=a.actor[from];
                    if(!p.visible||!test.nearArm(p,side))continue;
                    ++arms;
                    mesh.reset();
                    Costume shirt(mesh,from,p);
                    auto b=p.bone+(side?UPPER_R:UPPER_L);
                    shirt.limb(b[0].o,b[1].o,b[2].o,side?-1:1,true);
                    Hand(mesh,p,shirt.face,shirt.w,side).build(&shirt.fit);
                    test.covered=0;
                    test.test(mesh);
                    if(test.covered)++blocks;
                    if(test.nearest<76||test.covered){
                        recorded=true;
                        printf("%s,%d,%d,%d,%d,%d,%d,%.2f,%.3f,%d,%d\n",id.c_str(),i,tall,int(r),int(from),side,
                            int(sh.kind),sh.start,test.nearest,std::popcount(test.covered),int(test.covered&1));
                    }
                }
                if(!recorded)printf("%s,%d,%d,%d,,,%d,%.2f,,0,0\n",
                                     id.c_str(),i,tall,int(r),int(sh.kind),sh.start);
            }
        }
    }
    fflush(stdout);
    fprintf(stderr,"%s %d faces %d near arms %d occlusions\n",id.c_str(),faces,arms,blocks);
}
}
int main(int argc,char**argv){
    try{
        puts("id,frame,tall,role,from,side,kind,start,near,hits,center");
        vector<string> ids(argv+1,argv+argc);
        if(ids.empty()){
            namespace fs=std::filesystem;
            for(auto& e:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
                auto s=e.path().stem().string();
                if(e.is_regular_file()&&s.starts_with("book-")&&e.path().extension()==".pose")ids.push_back(s.substr(5));
            }
            if(ids.empty())throw std::runtime_error("Missing poses");
            std::sort(ids.begin(),ids.end());
        }
        for(auto& id:ids)run(id);
        return 0;
    }catch(const std::exception& e){
        fprintf(stderr,"%s\n",e.what());
        return 1;
    }
}
