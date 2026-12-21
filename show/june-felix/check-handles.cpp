#include "direction.hpp"
#include "handle-mesh.hpp"

using namespace jf;
namespace {
using fixtures::Handle;
// A pad can be clear of the arch on both frame boundaries and still
// cross it while it closes. Interpolate the moving skin in the room
// and the rigid handle on its shortest rotation. Keep the CSV at 30 Hz.
struct Sweep {
    vector<V> last;
    Frame start;
    int previous=-2,intervals=0;
    float minimum=99,when=0,padGap=-99;
    void examine(int frame,const Handle& bar,Frame end,const Mesh& hand,
                 const size_t* parts=nullptr,bool pinch=false){
        if(frame==previous+1){
            if(hand.v.size()!=last.size())throw std::runtime_error("Hand topology changed");
            intervals++;
            for(int j=1;j<8;j++){
                float t=j/8.f;
                Frame fixture=shortTurn(start,end,t);
                float thumb=99,index=99;
                for(size_t i=0;i<last.size();i++){
                    V v=mix(last[i],hand.v[i].p.xyz,t);
                    float gap=bar(fixture.local(v));
                    if(gap<minimum){minimum=gap;when=previous+t;}
                    if(parts&&i>=parts[0]&&i<parts[1])index=fminf(index,gap);
                    if(parts&&i>=parts[4]&&i<parts[5])thumb=fminf(thumb,gap);
                }
                if(pinch)padGap=fmaxf(padGap,fmaxf(index,thumb));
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
        if(intervals<7||minimum<-.5f||padGap>.6f)throw std::runtime_error("Review moving grip in "+id);
    }
};
// Check the generated jet in both moving frames. A good grip can
// still carry the stream away from the lip or through the rim.
void checkPour(const Take& take){
    Mesh water;water.charted=true;
    int frames=0;
    float spout=0,radial=0,depth=0;
    for(const auto& a:take.frames){
        if(a.pouring<0||a.pouring>=1.438f)continue;
        if(!a.prop[KETTLE].visible||!a.prop[MUG2].visible)
            throw std::runtime_error("Missing kettle or cup during the pour");
        water.reset();
        Props(water).stream(a);
        auto jet=water.charts.at(0);
        auto centre=[&](int ring){
            V sum{};
            for(int k=0;k<jet.nu;k++)
                sum+=water.v.at(jet.base+ring*(jet.nu+1)+k).p.xyz;
            return sum/float(jet.nu);
        };
        V source=Props::spoutLip().local(centre(0));
        V end=a.prop[MUG2].model.local(a.prop[KETTLE].model.at(centre(jet.nv)));
        spout=std::max(spout,len(source-V{-10.05f,-11.10f,0}));
        radial=std::max(radial,hypotf(end.x,end.z));
        depth=std::max(depth,fabsf(end.y-a.teaLevel()+3.f));
        frames++;
    }
    fprintf(stderr,"%d stream poses, spout %.4f mm, cup radius %.3f mm, depth error %.4f mm\n",
            frames,spout,radial,depth);
    if(frames!=44||spout>.01f||depth>.01f||radial>3.5f)
        throw std::runtime_error("Review the pour into June's cup");
}
void examine(const Handle& bar,const string& id){
    Take take(id);rehearse(take);
    if(id=="16")checkPour(take);
    const bool latch=id=="10",kettle=id=="14"||id=="15"||id=="16",dessert=id.starts_with("05");
    const Role cast=latch||dessert||id=="15"?FELIX:JUNE;
    const int side=latch||dessert||id=="14"?0:1;
    Mesh skin;
    Sweep sweep;
    int i=0,run=0,longest=0,held=0;
    float bend=0,across=0,curl=0,twist=0,opposition=-99;
    float worst=99;
    for(const auto& a:take.frames){
        int frame=i++;
        const auto& p=a.actor[cast];
        if(!p.visible){run=0;continue;}
        const auto& object=a.prop[kettle?KETTLE:SPOON];
        if(!latch&&!object.visible){run=0;continue;}
        // The pads can all stay on the arch even when the wrist
        // buckles under it. Measure the palm itself from the row of
        // knuckles, through the last frames of the release.
        if((id=="14"&&frame<65)||(id=="16"&&frame<110)||
           (id=="15"&&frame>=60&&frame<110)){
            Frame palm=Hand::plane(p,side);
            V fore=unit(palm.o-p.bone[side?ELBOW_R:ELBOW_L].o);
            bend=std::max(bend,acosf(std::clamp(dot(palm.z,fore),-1.f,1.f))/deg);
            across=std::max(across,asinf(std::clamp(fabsf(dot(palm.x,fore)),0.f,1.f))/deg);
        }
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
        bool spoon=!latch&&!kettle;
        bool loaded=spoon&&(dessert||id=="09b"||frame>=849);
        if((id=="09"&&((frame>=839&&frame<880)||frame>=945))||
           (id=="09b"&&frame>=40&&frame<=84)||
           (id=="05"&&(frame<22||(frame>=680&&frame<749))))
            sweep.examine(frame,bar,fixture,skin,ends,loaded&&(id!="09"||frame>849));
        // A fingertip can touch the steel and still be folded sideways.
        // Inspect the final joints in their moving bend plane.
        if(loaded)for(int j=0;j<4;++j){
            auto& d=p.finger[side][j];
            V a=unit(d[1].xyz-d[0].xyz),b=unit(d[2].xyz-d[1].xyz),c=unit(d[3].xyz-d[2].xyz);
            curl=fmaxf(curl,acosf(std::clamp(dot(b,c),-1.f,1.f))/deg);
            twist=fmaxf(twist,asinf(std::clamp(fabsf(dot(unit(cross(a,b)),c)),0.f,1.f))/deg);
        }
        size_t k=0;
        printf("%s,%d",id.c_str(),frame);
        int pads=0;
        for(int part=0;part<7;part++){
            auto end=ends[part];
            float gap=99;
            for(;k<end;k++)gap=fminf(gap,bar(fixture.local(skin.v[k].p.xyz)));
            worst=std::min(worst,gap);
            if(loaded&&(part==1||part==5))opposition=fmaxf(opposition,gap);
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
    if(id!="05~retrain")sweep.check(id);
    if(!latch&&!kettle){
        opposition=fmaxf(opposition,sweep.padGap);
        fprintf(stderr,"%s  spoon pinch %.3f mm, distal curl %.2f°, sideways %.2f°\n",
                id.c_str(),opposition,curl,twist);
        if(opposition<-.5f||opposition>.6f||curl>60||twist>10)
            throw std::runtime_error("Check thumb and fingers on spoon in "+id);
    }
    if(kettle){
        fprintf(stderr,"%s  peak wrist bend %.2f degrees, sideways %.2f degrees\n",
                id.c_str(),bend,across);
        if(bend>56||across>44)throw std::runtime_error("Check kettle wrist in "+id);
    }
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
