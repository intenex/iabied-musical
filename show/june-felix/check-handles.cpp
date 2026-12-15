// Measure the skinned palm and fingers against the actual triangles of
// the kettle grip, teaspoon stem and door lever. Measurements in mm.
// Negative distance means the nearest triangle sees the back of the
// sample. These are local tests on the sides of open-ended tubes.
// 99 is the reporting ceiling for points outside a 4 mm search margin.
#include "direction.hpp"
#include "interior.hpp"
using namespace jf;
namespace {
struct Triangle {
    V a,b,c,normal;
    V closest(V v)const{
        V u=unit(cross(b-a,c-a));
        V p=v-u*dot(v-a,u);
        if(dot(u,cross(b-a,p-a))>=0&&dot(u,cross(c-b,p-b))>=0&&dot(u,cross(a-c,p-c))>=0)
            return p;
        auto edge=[v](V x,V y){
            V d=y-x;
            return x+d*sat(dot(v-x,d)/dot(d,d));
        };
        V near=edge(a,b);
        for(V test:{edge(b,c),edge(c,a)})if(dot(v-test,v-test)<dot(v-near,v-near))near=test;
        return near;
    }
};
struct Bounds {
    V lo=vec(1e6f),hi=-vec(1e6f);
    int begin=0,end=0,left=0,right=0;
    float square(V p)const{
        V d=simd_max(V{},simd_max(lo-p,p-hi));
        return dot(d,d);
    }
};
struct Handle {
    vector<Triangle> faces;
    vector<Bounds> cells;
    int divide(int begin,int end){
        int next=int(cells.size());
        cells.emplace_back();
        Bounds node;
        node.begin=begin;node.end=end;
        for(int i=begin;i<end;++i)for(V p:{faces[i].a,faces[i].b,faces[i].c}){
            node.lo=simd_min(node.lo,p);
            node.hi=simd_max(node.hi,p);
        }
        if(end-begin>8){
            V size=node.hi-node.lo;
            int k=size.x<size.y?1:0;
            if(size.z>size[k])k=2;
            int middle=(begin+end)/2;
            auto order=[k](const Triangle& a,const Triangle& b){
                return a.a[k]+a.b[k]+a.c[k]<b.a[k]+b.b[k]+b.c[k];
            };
            std::nth_element(faces.begin()+begin,faces.begin()+middle,faces.begin()+end,order);
            node.left=divide(begin,middle);node.right=divide(middle,end);
        }
        cells[next]=node;
        return next;
    }
    // Locate the relevant surface by its first ring in prop space.
    // The door has two levers. Only the one in the hall faces Felix.
    Handle(const Mesh& m,Frame fixture,V start){
        for(auto chart:m.charts){
            if(chart.nu<3||chart.nv<2)continue;
            V p{};
            for(int j=0;j<chart.nu;j++)p+=fixture.local(m.v[chart.base+j].p.xyz);
            if(len(p/float(chart.nu)-start)>.01f)continue;
            size_t end=chart.base+(chart.nu+1)*(chart.nv+1);
            for(size_t j=0;j<m.tri.size();j+=3){
                if(m.tri[j]<chart.base||m.tri[j]>=end)continue;
                const auto& x=m.v[m.tri[j]];
                const auto& y=m.v[m.tri[j+1]];
                const auto& z=m.v[m.tri[j+2]];
                V a=fixture.local(x.p.xyz),b=fixture.local(y.p.xyz),c=fixture.local(z.p.xyz);
                V area=cross(b-a,c-a);
                if(len(area)<1.e-7f)continue;
                V normal=unit(area);
                if(dot(fixture.dir(normal),x.n.xyz+y.n.xyz+z.n.xyz)<0)normal=-normal;
                faces.push_back({a,b,c,normal});
            }
        }
        if(faces.empty())throw std::runtime_error("Handle mesh missing");
        divide(0,int(faces.size()));
    }
    void visit(int index,V v,float& limit,float& sign)const{
        const auto& node=cells[index];
        if(node.left){
            int i=node.left,j=node.right;
            if(cells[j].square(v)<cells[i].square(v))std::swap(i,j);
            if(cells[i].square(v)<limit)visit(i,v,limit,sign);
            if(cells[j].square(v)<limit)visit(j,v,limit,sign);
        }else for(int i=node.begin;i<node.end;i++){
            V d=v-faces[i].closest(v);
            if(dot(d,d)<limit){
                limit=dot(d,d);
                sign=dot(d,faces[i].normal)<0?-1:1;
            }
        }
    }
    float operator()(V v)const{
        if(!std::isfinite(dot(v,v)))throw std::runtime_error("Non-finite sample");
        if(cells.front().square(v)>16)return 99.f;
        float distance=1.e6f,sign=1.f;
        visit(0,v,distance,sign);
        return sign*sqrtf(distance);
    }
};
// A pad can be clear of the arch on both frame boundaries and still
// cross it while it closes. Interpolate the moving skin in the room
// and the rigid handle on its shortest rotation. Keep the CSV at 30 Hz.
struct Sweep {
    vector<V> last;
    Frame start;
    int previous=-2,intervals=0;
    float minimum=99,when=0;
    void examine(int frame,const Handle& bar,Frame end,const Mesh& hand){
        if(frame==previous+1){
            if(hand.v.size()!=last.size())throw std::runtime_error("Hand topology changed");
            intervals++;
            for(int j=1;j<8;j++){
                float t=j/8.f;
                Frame fixture=shortTurn(start,end,t);
                for(size_t i=0;i<last.size();i++){
                    V v=mix(last[i],hand.v[i].p.xyz,t);
                    float gap=bar(fixture.local(v));
                    if(gap<minimum){minimum=gap;when=previous+t;}
                }
            }
        }
        previous=frame;
        start=end;
        last.resize(hand.v.size());
        for(size_t i=0;i<last.size();i++)last[i]=hand.v[i].p.xyz;
    }
    void check(const string& id)const{
        fprintf(stderr,"%s  %d intervals at 240 Hz, closest %.3f mm at %.3f\n",
                id.c_str(),intervals,minimum,when);
        if(intervals<7||minimum<-.5f)throw std::runtime_error("Review moving grip in "+id);
    }
};
void examine(const Handle& bar,const string& id){
    Take take(id);rehearse(take);
    const bool latch=id=="10",kettle=id=="14"||id=="15"||id=="16",dessert=id.starts_with("05");
    const Role cast=latch||dessert||id=="15"?FELIX:JUNE;
    const int side=latch||dessert||id=="14"?0:1;
    Mesh skin;
    Sweep sweep;
    int i=0,run=0,longest=0,held=0;
    float worst=99;
    for(const auto& a:take.frames){
        int frame=i++;
        const auto& p=a.actor[cast];
        if(!p.visible){run=0;continue;}
        const auto& object=a.prop[kettle?KETTLE:SPOON];
        if(!latch&&!object.visible){run=0;continue;}
        Frame fixture=latch?outsideLever(a.door):object.model;
        if(bar.cells[0].square(fixture.local(p.bone[side?WRIST_R:WRIST_L].o))>sq(204)){run=0;continue;}
        skin.reset();
        Hand hand(skin,p,Head(cast,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,side);
        hand.sweep();hand.web();
        size_t ends[7]={skin.v.size()};
        for(int n=0;n<5;n++){hand.finger(n);ends[n+1]=skin.v.size();}
        hand.knuckles();ends[6]=skin.v.size();
        // Include the approach and the part of each release in which
        // a fingertip could still catch on the other side of the grip.
        float t=a.time;
        if((latch&&t>32.19f)||(id=="14"&&t>.84f&&t<1.85f)||
           (id=="15"&&t>1.94f&&t<3.83f)||(id=="16"&&t>2.69f&&t<3.65f))
            sweep.examine(frame,bar,fixture,skin);
        size_t k=0;
        printf("%s,%d",id.c_str(),frame);
        int pads=0;
        for(int part=0;part<7;part++){
            auto end=ends[part];
            float gap=99;
            for(;k<end;k++)gap=fminf(gap,bar(fixture.local(skin.v[k].p.xyz)));
            worst=std::min(worst,gap);
            if(part>=1&&part<=5&&gap<.6f)pads++;
            printf(",%.4f",gap);
        }
        puts("");
        run=pads>=2?run+1:0;
        if(run)held++;
        longest=std::max(run,longest);
    }
    fprintf(stderr,"%s  %d contact frames, longest grip %d, minimum gap %.3f mm\n",
            id.c_str(),held,longest,worst);
    // Both dessert scenes and the short pickup retain the spoon throughout.
    if(latch||kettle)sweep.check(id);
    bool throughout=dessert||id=="09b";
    if(worst<-.5f||longest<10||(throughout&&held!=i))
        throw std::runtime_error("Review grip in "+id);
}
}
int main(){
    try{
        puts("id,frame,palm,index,middle,ring,little,thumb,knuckles");
        Mesh m;m.charted=true;
        Props(m).kettle(0);
        Handle grip(m,{},V{-72,217,2});
        for(auto id:{"14","15","16"})examine(grip,id);
        m.reset();Props(m).spoon(0);
        Handle stem(m,{},V{0,25,-89});
        for(auto id:{"05","05~retrain","09","09b"})examine(stem,id);
        m.reset();Interior(m).door(0);
        examine(Handle(m,outsideLever(0),V{65,0,53}),"10");
    }catch(const std::exception& e){
        fprintf(stderr,"check-handles: %s\n",e.what());return 1;
    }
}
