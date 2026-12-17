// Inspect the animated food itself, in millimetres. The hand, utensil
// and teeth have their own contact tests. A correct grasp alone cannot
// tell us if the food left a mark or if it reappeared after a cut.
#include "direction.hpp"
#include "properties.hpp"
using namespace jf;

namespace {
void require(bool good,const char* reason){
    if(!good)throw std::runtime_error(reason);
}

V lips(const Action& a,float& opening){
    const auto& pose=a.actor[FELIX];
    Head h(FELIX,pose.e);
    h.tissue=pose.tissue;
    auto skull=pose.skull(FELIX);
    V upper=skull.at(h.skin(0,h.mouthY,false,true).p.xyz);
    V lower=skull.at(h.skin(0,h.mouthY,false,false).p.xyz);
    opening=len(upper-lower);
    return (upper+lower)*.5f;
}

struct Sandwich {
    // A narrow section through the corner in the direction of the bite.
    // Keep both slices, the two fillings and the leaves separate.
    std::array<float,5> edge{};
    Mesh mesh;
    explicit Sandwich(const Action& a){
        mesh.charted=true;
        Props(mesh).sandwich(a);
        require(mesh.charts.size()==edge.size(),"Review sandwich layers");
        for(size_t j=0;j<edge.size();j++){
            auto [base,nu,nv]=mesh.charts[j];
            for(int k=0;k<(nu+1)*(nv+1);k++){
                V v=mesh.v[base+k].p.xyz;
                if(fabsf(.666f*v.x-.746f*v.z)<3.5f)
                    edge[j]=std::max(edge[j],-.746f*v.x-.666f*v.z);
            }
        }
    }
    float distance(const Frame& meal,V target) const {
        float d=999;
        for(auto& v:mesh.v)d=std::min(d,len(meal.at(v.p.xyz)-target));
        return d;
    }
    // Compare the lower crust to the flat centre and rising rim of
    // the plate. Approximate its polygonal outline by a circle.
    float height(const Action& a) const {
        float d=999;
        for(auto& v:mesh.v)if(int(v.p.w)==BREAD){
            V p=a.prop[PLATE].model.local(a.prop[SANDWICH].model.at(v.p.xyz));
            float r=sqrtf(sq(p.x)+sq(p.z));
            require(r<94,"Sandwich over the edge of the plate");
            d=std::min(d,p.y-7-std::max(r-62,0.f)*(7.f/32));
        }
        return d;
    }
};

void lunch(const Take& take){
    const bool first=take.id=="03",landing=take.id=="04";
    const auto& initial=take.at(0);
    Sandwich start(initial);
    auto last=start.edge;
    int biteFrames=0,contact=0;
    float least=999,widest=0;
    for(int i=0;i<int(take.frames.size());i++){
        const auto& a=take.at(i);
        require(a.prop[SANDWICH].visible,"Missing lunch");
        if(!first || i<685 || i>715){
            require(a.bitten==(first&&i<685?0:1)&&a.squeeze==0,"Bite continuity");
            continue;
        }
        Sandwich food(a);
        float opening;
        auto center=lips(a,opening);
        float gap=food.distance(a.prop[SANDWICH].model,center);
        least=std::min(least,gap);
        if(gap<5){
            contact++;
            widest=std::max(widest,opening);
        }
        for(size_t j=0;j<last.size();j++){
            float travel=last[j]-food.edge[j];
            require(travel>=-.001f&&travel<20,"Corner jumped or grew back");
        }
        if(last[0]-food.edge[0]>.5f){
            require(a.squeeze>.92f&&contact>=3,"Bite before contact");
            biteFrames++;
        }
        last=food.edge;
        printf("03,%d,%.3f,%.3f,%.3f,%.3f,%.3f,%.3f,%.3f\n",
            i,gap,opening,last[0],last[1],last[2],last[3],last[4]);
    }
    Sandwich end(take.frames.back());
    for(size_t j=0;j<last.size();j++){
        require(end.edge[j]>25&&end.edge[j]<39,"Missing bite in a layer");
        if(first)require(start.edge[j]-end.edge[j]>30,"Insufficient corner lost");
        else require(start.edge[j]==end.edge[j],"Bite changed after the cut");
    }
    if(first){
        require(least<2&&widest>20&&biteFrames>=3,"Check mouth contact or bite timing");
        fprintf(stderr,"03  %d contact frames within 5 mm of lip centre, %d bite frames\n",contact,biteFrames);
    }
    if(landing){
        float prev=999;
        int resting=0;
        for(int i=905;i<int(take.frames.size());i++){
            const auto& a=take.at(i);
            require(a.prop[PLATE].visible,"Missing plate");
            float gap=end.height(a);
            require(gap>=-.15f&&gap<=prev+.1f,"Sandwich crossed the plate or bounced");
            if(i==908)require(gap>20,"Sandwich fell before the release");
            if(i>=911){
                require(gap<.3f,"Floating sandwich");
                resting++;
            }
            prev=gap;
        }
        fprintf(stderr,"04  %d frames at rest, plate gap %.3f mm\n",resting,prev);
    }else if(!first&&take.id!="03~look-inside"){
        for(const auto* a:{&initial,&take.frames.back()}){
            float gap=end.height(*a);
            require(gap>=-.15f&&gap<.3f,"Check the sandwich after the cut");
        }
    }
}

struct Cream {
    Mesh m;
    Cream(float clock,float drag){ Props(m).carton(clock,drag); }
    // Project the cream triangles onto the spoon vertex in carton space.
    // Keep the meniscus but skip loose crumbs and traces above the rim.
    float height(V p) const{
        for(size_t j=0;j<m.tri.size();j+=3){
            auto &x=m.v[m.tri[j]],&y=m.v[m.tri[j+1]],&z=m.v[m.tri[j+2]];
            if(int(x.p.w)!=GLAZE)continue;
            auto a=x.p.xyz,b=y.p.xyz,c=z.p.xyz;
            // Only the broad ice surface uses its local x,z as UVs.
            if(x.uv.x!=a.x||x.uv.y!=a.z||y.uv.x!=b.x||y.uv.y!=b.z)continue;
            if(p.x<std::min(a.x,std::min(b.x,c.x))||p.x>std::max(a.x,std::max(b.x,c.x))||
               p.z<std::min(a.z,std::min(b.z,c.z))||p.z>std::max(a.z,std::max(b.z,c.z)))continue;
            V v=b-a,w=c-a,d=p-a;
            float den=v.x*w.z-w.x*v.z;
            if(fabsf(den)<1.e-7f)continue;
            float t=(d.x*w.z-d.z*w.x)/den,u=(d.z*v.x-d.x*v.z)/den;
            if(t>=0&&u>=0&&t+u<=1)return a.y+t*v.y+u*w.y;
        }
        return -999;
    }
};

void dessertTest(const Take& take){
    if(take.id!="05"){
        for(const auto& a:take.frames)
            require(a.scoop==0&&Props::scrape(a)==1,"Spoon refilled or track reset on cut");
        return;
    }
    Mesh spoon;
    int tastes=0,loaded=0,emptied=0;
    float last=1,furrow=0,closest=999,wall=999,tip=999;
    float priorDepth=999,priorGap=999;
    for(int i=0;i<int(take.frames.size());++i){
        const auto& a=take.at(i);
        require(a.prop[SPOON].visible&&a.prop[CARTON].visible,"Missing utensil or carton");
        if(i>11&&(i<679||i>735)){
            require(a.scoop==0&&Props::scrape(a)==(i<679?0:1),"Scoop continuity");
            continue;
        }
        auto cup=a.prop[CARTON].model,tool=a.prop[SPOON].model;
        float drag=Props::scrape(a);
        float opening;
        V center=lips(a,opening);
        spoon.reset();
        Props(spoon).spoon(a.scoop);
        float height=0,near=999,depth=999;
        bool dig=i>=680&&i<700;
        Cream surface(a.clock,drag);
        for(const auto& v:spoon.v){
            auto world=tool.at(v.p.xyz);
            bool food=int(v.p.w)==MATTE;
            if(food){
                near=std::min(near,len(world-center));
                height=std::max(height,v.p.y);
            }
            if(!dig)continue;
            V q=cup.local(world);
            float r=sqrtf(sq(q.x)+sq(q.z));
            if(q.y<110)wall=std::min(wall,47+std::max(q.y-68,0.f)*.051f-r);
            if(r<49&&q.y<110&&!food)depth=std::min(depth,q.y-surface.height(q));
        }
        require((height>0)==(a.scoop>0),"Spoonful geometry does not follow action");
        if(a.scoop>.99f)require(height>28,"Spoon missing its load");
        if(dig){
            closest=std::min(closest,depth);
            if(a.scoop>last+.001f){
                // The last fraction of the mound rounds out as the metal
                // clears the furrow. Allow one frame to settle on exit.
                bool leaving=priorDepth<0&&last>.98f&&depth<3;
                require((depth<0||leaving)&&drag>0,"Spoon filled outside the ice cream");
                ++loaded;
            }
            if(drag==1){
                Cream prior(a.clock,0);
                V track={15,0,14};
                float y=surface.height(track);
                require(y>68&&y<100,"Missing ice cream surface");
                furrow=std::max(furrow,prior.height(track)-y);
            }
        }
        if(a.scoop<last-.001f){
            // At zero there are no remaining vanilla vertices.
            float gap=a.scoop>0?near:priorGap;
            require(gap<10&&opening>10,"Spoon emptied away from the mouth");
            tip=std::min(tip,near);
            ++emptied;
        }
        if(a.scoop==0&&last>0){
            require(tip<2&&emptied>=4,"Check spoon contact and transfer");
            ++tastes;emptied=0;tip=999;
        }
        priorDepth=depth;priorGap=near;last=a.scoop;
    }
    require(wall>0&&loaded>=6&&closest< -10&&furrow>8&&tastes==2,"Check ice cream continuity");
    fprintf(stderr,"05  %d tastes, %.2f mm wall clearance, %.2f mm track in the ice cream\n",tastes,wall,furrow);
}
}
int main(){
    try{
        puts("id,frame,lip_centre_mm,opening_mm,lower_slice,cheese,tomato,leaf,upper_slice");
        for(auto key:{"03","03~look-inside","04","04~real-case","05","05~retrain","06"}){
            Take take(key);
            rehearse(take);
            lunch(take);
            if(take.id>="05")dessertTest(take);
        }
    }catch(const std::exception& e){
        fprintf(stderr,"check-food: %s\n",e.what());
        return 1;
    }
}
