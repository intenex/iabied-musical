// The handset rolls from a flat pickup into the reading pose and back.
// Inspect the skin against the camera bump, bezel and display in the
// moving phone frame. Measure thumb contact independently of the back.
#include "direction.hpp"
using namespace jf;

namespace {
struct Stroke {
    float start,release,end;
    float bottom=99,top=-99,lift=0;
    void sample(float time,float y,float z,float gap){
        if(time<start||time>end)return;
        if(time<=release&&gap<.18f&&y>9){
            bottom=fminf(bottom,z);
            top=fmaxf(top,z);
        }
        if(time>release)lift=fmaxf(lift,gap);
    }
    void check()const{
        fprintf(stderr,"02  thumb travel on screen %.2f mm, lift %.2f mm\n",top-bottom,lift);
        if(top-bottom<12||lift<.7f)throw std::runtime_error("Check swipe and airborne return");
    }
};

void check(const string& id){
    Take take(id);rehearse(take);
    Stroke first{.31f,.64f,1.04f},second{4.87f,5.44f,5.97f};
    Mesh g;
    Frame start;
    vector<V> previous;
    int held=0,upright=0,intervals=0;
    float worst=99,thumb=-99,back=-99,cradle=-99,angle=0;
    for(size_t i=0;i<take.frames.size();++i){
        const auto& a=take.frames[i];
        float t=phoneTime(id,a.time);
        if(t<-.35f)continue;
        const auto& p=a.actor[FELIX];
        if(!p.visible||!a.prop[PHONE].visible)throw std::runtime_error("Missing phone or actor");
        Frame cell=a.prop[PHONE].model;
        g.reset();
        Hand h(g,p,Head(FELIX,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,1);
        h.sweep();h.web();
        size_t edges[7]={g.v.size()};
        for(int k=0;k<5;k++){h.finger(k);edges[k+1]=g.v.size();}
        h.knuckles();edges[6]=g.v.size();
        // Rapid turn through the rounded lower corner. The pinky has
        // to clear the case between the two sampled poses as well.
        int count=(previous.empty()||t>1)?1:8;
        if(count>1){
            if(previous.size()!=g.v.size())throw std::runtime_error("Hand topology changed");
            ++intervals;
        }
        float gap[7],minimum=99;
        V pad[7]{};
        for(int sample=1;sample<=count;sample++){
            float f=float(sample)/count;
            Frame current=sample==count?cell:shortTurn(start,cell,f);
            size_t k=0;
            for(int part=0;part<7;part++){
                gap[part]=99;
                for(;k<edges[part];++k){
                    V v=g.v[k].p.xyz;
                    if(sample!=count)v=mix(previous[k],v,f);
                    V q=current.local(v);
                    if(fabsf(q.x)>44||fabsf(q.z)>85||fabsf(q.y)>18)continue;
                    float d=phoneDistance(q);
                    if(!std::isfinite(d))throw std::runtime_error("Non-finite hand");
                    if(d<gap[part]){gap[part]=d;pad[part]=q;}
                }
                minimum=fminf(minimum,gap[part]);
            }
        }
        previous.resize(g.v.size());start=cell;
        for(size_t k=0;k<g.v.size();k++)previous[k]=g.v[k].p.xyz;
        worst=fminf(worst,minimum);
        if(a.handset>=.999f){
            held++;
            back=fmaxf(back,fmaxf(gap[1],gap[3]));
            if(a.tap>=.999f)thumb=fmaxf(thumb,gap[5]);
            angle=fmaxf(angle,acosf(std::clamp(dot(h.fore,h.palm.z),-1.f,1.f))/deg);
            if(t>.84f){
                upright++;
                if(pad[4].z>-74)throw std::runtime_error("Little finger above the bottom rail");
                cradle=fmaxf(cradle,gap[4]);
                if(a.tap>.999f&&pad[5].y<8.9f)throw std::runtime_error("Thumb missed the display");
            }
            if(id=="02")for(auto stroke:{&first,&second})stroke->sample(a.time,pad[5].y,pad[5].z,gap[5]);
        }
        printf("%s,%zu,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f\n",
               id.c_str(),i,minimum,gap[1],gap[2],gap[3],gap[4],gap[5]);
    }
    fprintf(stderr,"%s  %d held, %d intervals at 240 Hz, minimum %.3f mm, back %.3f, "
            "bottom %.3f, thumb %.3f, peak bend %.2f°\n",
            id.c_str(),held,intervals,worst,back,cradle,thumb,angle);
    if(held<40||intervals<37||upright<13||thumb<-.3f||worst<-.35f||
       back>.21f||cradle>.21f||thumb>.25f||angle>40)
        throw std::runtime_error("Check phone grip in "+id);
    if(id=="02"){first.check();second.check();}
}
}
int main(){
    try{
        puts("id,frame,intervalMin,index,middle,ring,little,thumb");
        for(auto id:{"02","11","12"})check(id);
    }catch(const std::exception& e){
        fprintf(stderr,"check-phone: %s\n",e.what());return 1;
    }
}
