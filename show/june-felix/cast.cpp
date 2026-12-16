// Transfer the costume panels, hand topology, sculpt and facial library to
// the Blender importer. This is an intermediate file, not the film pose cache.
#include "library/record.hpp"
#include <filesystem>

using namespace jf;
namespace fs=std::filesystem;
namespace {
struct Target {
    string label;
    Expression e;
    int isolate=0;
};
using Targets=vector<Target>;

Targets performances(){
    // Each phoneme is a complete mouth. Cross-fade between them rather
    // than stacking full jaw excursions. The individual channels are
    // useful for detail, the expressions for finding an acting beat.
    Targets targets={
        {"jawOpen",{.jaw=1}},
        {"lipSeal",{.close=1,.press=1}},
        {"lipPucker",{.pucker=1}},
        {"lipFunnel",{.funnel=1}},
        {"lipTuck",{.tuck=1}},
        {"lipStretch",{.stretch=.88f}},
        {"upperLipRaise",{.lift=1}},
        {"lowerLipDown",{.lower=1}},
        {"mouthLeft",{.side=.61f}},
        {"mouthRight",{.side=-.61f}},
        {"tongueUp",{.tongue=1}},
        {"tongueOut",{.th=1}},
        {"smile",{.smile=.91f}},
        {"smirkLeft",{.smile=.34f,.wry=.37f}},
        {"smirkRight",{.smile=.34f,.wry=-.37f}},
        {"frown",{.frown=1}},
        {"pout",{.pout=1}},
        {"cheekRaise",{.cheek=1}},
        {"blink",{.blink=1}},
        {"blinkLeft",{.blink=1},1},
        {"blinkRight",{.blink=1},-1},
        {"squint",{.squint=1}},
        {"eyesWide",{.wide=1}},
        {"heavyLids",{.droop=1}},
        {"browInnerUp",{.inner=1}},
        {"browOuterUp",{.outer=1}},
        {"browKnit",{.knit=1}},
        {"archLeft",{.arch=1}},
        {"archRight",{.arch=-1}},
        {"lookLeft",{.gazeX=.303f}},
        {"lookRight",{.gazeX=-.303f}},
        {"lookUp",{.gazeY=.252f}},
        {"lookDown",{.gazeY=-.319f}},
        {"say_MBP",{.jaw=.05f,.close=1,.press=.94f,.pucker=.13f}},
        {"say_FV",{.jaw=.23f,.tuck=1,.stretch=.19f,.lift=.57f}},
        {"say_TH",{.jaw=.236f,.lift=.21f,.tongue=.73f,.th=1}},
        {"say_TD",{.jaw=.227f,.stretch=.22f,.lift=.22f,.tongue=1}},
        {"say_KG",{.jaw=.359f,.lift=.19f,.tongue=.38f}},
        {"say_CH",{.jaw=.209f,.pucker=.213f,.funnel=.564f,.lift=.34f,.tongue=.32f}},
        {"say_SZ",{.jaw=.093f,.stretch=.483f,.lift=.571f,.tongue=.58f}},
        {"say_LN",{.jaw=.31f,.stretch=.187f,.lift=.17f,.tongue=1}},
        {"say_R",{.jaw=.281f,.pucker=.39f,.funnel=.279f,.tongue=.548f}},
        {"say_AA",{.jaw=.982f,.lift=.242f,.lower=.217f,.tongue=.124f}},
        {"say_EH",{.jaw=.513f,.stretch=.338f,.lift=.304f,.tongue=.174f}},
        {"say_EE",{.jaw=.314f,.stretch=.56f,.lift=.446f,.tongue=.244f}},
        {"say_OH",{.jaw=.683f,.pucker=.46f,.funnel=.931f,.lower=.171f}},
        {"say_OO",{.jaw=.24f,.pucker=.97f,.funnel=.586f}},
        {"laugh",{.jaw=.884f,.lift=.238f,.smile=1,.wry=.034f,.cheek=.82f,.blink=.208f,.squint=.756f,.inner=.11f,.outer=.217f}},
        {"listen",{.jaw=.13f,.side=-.087f,.frown=.36f,.inner=.66f,.knit=.19f,.arch=-.24f}},
        {"doubt",{.close=.91f,.press=.82f,.side=.164f,.wry=.07f,.frown=.437f,.squint=.48f,.knit=.66f,.arch=1}},
        {"surprise",{.jaw=.456f,.funnel=.261f,.wide=.859f,.inner=.82f,.outer=.918f}},
        {"resigned",{.close=.829f,.press=.67f,.side=.106f,.frown=.76f,.pout=.21f,.droop=.615f,.inner=.52f,.knit=.213f}},
        {"warmth",{.jaw=.13f,.smile=.678f,.wry=-.046f,.cheek=.447f,.squint=.11f,.inner=.36f,.outer=.14f}},
    };
    for(auto& t:targets)if(t.label.starts_with("say_")){
        t.e.speech=1;
        if(t.label=="say_SZ")t.e.sibilant=1;
        if(t.label=="say_CH")t.e.sibilant=.86f;
    }
    return targets;
}

void writeBlock(std::ostream& f,const void* data,size_t bytes){
    if(!f.write(reinterpret_cast<const char*>(data),bytes))throw std::runtime_error("File write failed");
}
void save(const fs::path& folder,const string& name,const Mesh& g){
    static_assert(sizeof(Vertex)==64&&sizeof(Mesh::Chart)==12);
    if(g.v.empty()||g.tri.empty()||g.charts.empty())throw std::runtime_error("Empty part "+name);
    if(g.tri.size()%6)throw std::runtime_error("Non-quad "+name);
    for(int k=0;k<int(g.tri.size());k+=6)
        if(g.tri[k+3]!=g.tri[k]||g.tri[k+4]!=g.tri[k+2])throw std::runtime_error("Bad quad");
    uint32_t info[]={uint32_t(g.v.size()),uint32_t(g.tri.size()),uint32_t(g.charts.size())};
    std::ofstream f(folder/(name+".jfm"),std::ios::binary);
    writeBlock(f,"JFM1",4);
    writeBlock(f,info,sizeof(info));
    writeBlock(f,g.v.data(),g.v.size()*sizeof(Vertex));
    writeBlock(f,g.tri.data(),g.tri.size()*sizeof(uint32_t));
    writeBlock(f,g.charts.data(),g.charts.size()*sizeof(Mesh::Chart));
}

// The shader slides an iris under the aperture. A portable morph target
// cannot animate UVs. Expand the corneal caps under the lid and slide the
// textured centre over the same spherical section instead. This also keeps
// the pupil round during a half blink.
void corneas(Mesh& g,const Head& h){
    for(auto part:g.charts){
        const auto [first,nu,nv]=part;
        if(int(g.v[first].p.w)!=EYE)continue;
        float sign=g.v[first].p.x<0?-1.f:1.f;
        for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){
            auto& a=g.v[first+i+(nu+1)*j];
            float w=h.eyeR*1.094f;
            float dx=sign*(i*2.f/nu-1.f)*w;
            float y=(j*2.f/nv-1.f)*20.25f;
            float ix=(dx-h.irisShift()+sign*h.vergence())*(1+.083f*sq(dx/h.eyeR));
            float iy=y-h.irisCenter(sign);
            // Reuse the measured radius and tilt on each side. These
            // belong in the rest UVs. The look targets slide the cap
            // itself because glTF morphs cannot move a UV coordinate.
            a.uv.xy=h.detail&&h.detail->orbit.active?
                h.detail->orbit.irisUV(sign,h.irisAxes(),ix,iy):P{ix/h.irisAxes().x,iy/h.irisAxes().y};
            dx+=h.irisTravel()*h.e.gazeX*ramp(w,9.51f,fabsf(dx));
            y+=h.verticalTravel()*h.e.gazeY*ramp(20.25f,10.41f,fabsf(y));
            float x=sign*h.eyeX+dx;
            Head::Eye o=h.orbit(x);
            float border=std::max(y-o.upper,o.lower-y);
            float z=h.cornea(x,y)+.18f-2.31f*ss(.967f,1.09f,o.d)
                    -ss(1.98f,5.09f,border)*2.22f-ss(7,12,border)*3.33f-1.36f*h.e.blink;
            if(!h.elder&&!h.kid){
                // A portable lid slides over a larger cap than the one
                // sampled by the shader. Seat the hidden continuation
                // inside the socket, particularly behind the upper fold.
                float outer=ss(.26f,.96f,o.q);
                z-=(2.94f+3.21f*outer)*ss(.11f,3.74f,border);
                z-=ss(3.3f,8.59f,border)*4.44f;
            }
            a.p.xyz=V{x,y,z};
            a.n.xyz=unit(V{dx/28+sign*.21f,y/28,1});
        }
    }
}

Mesh portrait(Role id,const Pose& pose,const Target& target){
    Mesh g;
    g.charted=true;
    Head head(id,target.e,pose.convergence);
    head.build(g);
    corneas(g,head);
    head.fit(g);
    auto frame=pose.skull(id);
    for(auto& a:g.v){a.p.xyz=frame.at(a.p.xyz);a.n.xyz=frame.normal(a.n.xyz);}
    return g;
}
// Calibrate the shape keys on the same meridians as the movie. Store
// millimetres in head space so the fine rig can reuse the standard curves.
void landmarks(std::ostream& out,Role id,Expression e){
    Head head(id,e);
    auto split=head.lips(0);
    float row[portable::samples+1],*q=row;
    *q++=split.top-split.low;
    portable::sample(q,head);
    writeBlock(out,row,sizeof(row));
}

// Evaluate a small representative subset of the actual takes during
// rigging. Restrict the correction to the lower face. The eyes, scalp,
// back of the head and ears retain the freely editable original keys.
void samples(Role id,const fs::path& folder){
    constexpr int controls=29;
    static_assert(sizeof(Expression)==controls*sizeof(float));
    auto bind=fitting(id);
    auto frame=bind.skull(id);
    auto rest=portrait(id,bind,{"Basis",{}});
    float inverse=1.f/dot(frame.x,frame.x);
    vector<uint32_t> index;
    std::ofstream mask(folder/"support.bin",std::ios::binary);
    for(uint32_t i=0;i<rest.v.size();i++){
        V at=frame.local(rest.v[i].p.xyz)*inverse;
        float w=ss(-23,-45,at.y)*ss(68,48,fabsf(at.x))*ss(2,34,at.z);
        if(w>.001f){
            index.push_back(i);
            writeBlock(mask,&i,sizeof(i));
            writeBlock(mask,&w,sizeof(w));
        }
    }
    if(index.empty())throw std::runtime_error("Missing mouth support");
    std::ifstream inputs(folder/"expressions.bin",std::ios::binary);
    std::ofstream out(folder/"surfaces.bin",std::ios::binary);
    vector<float> row;
    row.reserve(3*index.size());
    Expression e;
    int count=0;
    while(inputs.read(reinterpret_cast<char*>(&e),sizeof(e))){
        auto face=portrait(id,bind,{"Speech",e});
        if(face.v.size()!=rest.v.size())throw std::runtime_error("Mouth topology changed");
        row.clear();
        for(auto i:index){
            V d=face.v[i].p.xyz-rest.v[i].p.xyz;
            for(int j=0;j<3;j++)row.push_back(d[j]);
        }
        writeBlock(out,row.data(),row.size()*sizeof(float));
        count++;
    }
    if(count==0||!inputs.eof()||inputs.gcount())throw std::runtime_error("Invalid speech samples");
    fprintf(stderr,"%s: %zu vertices in %d lower-face poses\n",castName[id],index.size(),count);
}

void shapes(const fs::path& folder,Role id,const Pose& p,const Mesh& base){
    std::ofstream names(folder/"faces.txt");
    std::ofstream measures(folder/"lips.raw",std::ios::binary);
    landmarks(measures,id,{});
    std::ofstream values(folder/"faces.raw",std::ios::binary);
    vector<float> points(base.v.size()*3);
    for(const auto& target:performances()){
        landmarks(measures,id,target.e);
        Mesh m=portrait(id,p,target);
        if(m.v.size()!=base.v.size()||m.tri!=base.tri)throw std::runtime_error("Face topology changed");
        float peak=0;
        for(size_t i=0;i<m.v.size();i++){
            V rest=base.v[i].p.xyz,diff=m.v[i].p.xyz-rest;
            if(target.isolate)diff*=ss(0,7,target.isolate*rest.x);
            if(!std::isfinite(len(diff)))throw std::runtime_error("Invalid face deformation");
            peak=std::max(peak,len(diff));
            for(int j=0;j<3;j++)points[3*i+j]=rest[j]+diff[j];
        }
        if(peak<.001f)throw std::runtime_error("Empty deformation "+target.label);
        names<<target.label<<"\n";
        writeBlock(values,points.data(),points.size()*sizeof(float));
    }
}

void exportActor(Role id){
    const fs::path root=highDetail?"out/june-felix/studio/detail":"out/june-felix/studio";
    const auto dir=root/castName[id];
    fs::create_directories(dir);
    auto pose=fitting(id);
    auto b=pose.bone;
    size_t n=0,t=0;
    Mesh g;
    g.charted=true;
    Costume suit(g,id,pose);
    auto part=[&](string label){
        save(dir,label,g);
        n+=g.v.size();t+=g.tri.size();
        g.reset();
    };
    {
        Scope hips(g,b[HIPS]);
        g.oval({0,4,0},{143*suit.w,96*suit.k,93*suit.w},suit.trousers,54,29);
    }
    part("Hips");
    for(int i=0;i<2;i++){
        int leg=i?THIGH_R:THIGH_L,arm=i?UPPER_R:UPPER_L;
        string side=i?".R":".L";
        suit.limb(b[leg].o,b[leg+1].o,b[leg+2].o,i?-1:1,false);
        part("Leg"+side);
        {
            Scope foot(g,b[leg+2]);
            Footwear{g,id,i?-1:1}.build();
        }
        part("Shoe"+side);
        suit.limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);
        part("Sleeve"+side);
        Hand(g,pose,suit.face,suit.w,i).build();
        part("Hand"+side);
    }
    suit.neck();part("Neck");
    suit.tops();part("Jacket");
    if(id==ADA){suit.schoolbag();part("Satchel");}
    {
        Scope head(g,suit.head);
        Groom(suit.face,g).build();
    }
    part("Groom");
    g=portrait(id,pose,{"Basis",{}});
    if(id==JUNE||id==FELIX){
        // Preserve the soft root shadow from the actual groom. The
        // portable cap has its own UVs for eye morphs, so transfer
        // only the neutral skin pigment from the dressed portrait.
        Mesh reference;
        reference.f=suit.head;
        Groom(suit.face,reference).portrait();
        if(reference.v.size()<g.v.size())throw std::runtime_error("Missing portrait");
        for(size_t i=0;i<g.v.size();i++){
            const auto& sample=reference.v[i];
            if(sample.p.w!=g.v[i].p.w)throw std::runtime_error("Portrait material order changed");
            if(int(sample.p.w)==SKIN)g.v[i].c.xyz=sample.c.xyz;
        }
    }
    shapes(dir,id,pose,g);
    part("Face");
    // Check we exported every surface of the shooting mesh once.
    Costume(g,id,pose).build();
    if(g.v.size()!=n||g.tri.size()!=t)throw std::runtime_error("Incomplete costume");
    fprintf(stderr,"%s: %zu vertices, %zu quads, %zu targets\n",castName[id],n,t/6,performances().size());
}
} // namespace
int main(int argc,char** argv){
    try{
        if(argc==4&&string(argv[1])=="--samples"){
            samples(castRole(argv[2]),argv[3]);
            return 0;
        }
        if(argc<2)throw std::runtime_error("cast ACTOR ...");
        for(int i=1;i<argc;i++)exportActor(castRole(argv[i]));
    }catch(const std::exception& e){fprintf(stderr,"cast: %s\n",e.what());return 1;}
}
