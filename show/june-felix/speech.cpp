// Sample the *posed mesh opening*, including smile, jaw, rounds and closure
// after the scene-specific performance changes. One row per visible face.
#include "direction.hpp"
using namespace jf;

// Project the cutting edges of the central incisors onto the vertical
// axis. Also locate the tongue relative to the upper cutting edge.
// Both measurements use the deformed mesh, including the rounded enamel.
struct OralSection {float clearance,tipDepth;};
static OralSection section(Head& head,Mesh& oral){
    oral.reset();
    head.oral(oral);
    float top=1e5f,bottom=-1e5f,edge=0,tip=-1e5f;
    for(const auto& v:oral.v){
        if(fabsf(v.p.x)>4.32f)continue;
        if(v.uv.z==-6)tip=std::max(tip,v.p.z);
        if(int(v.p.w)!=ENAMEL)continue;
        if(v.uv.z>0&&v.p.y<top){top=v.p.y;edge=v.p.z;}
        if(v.uv.z<0)bottom=std::max(bottom,v.p.y);
    }
    if(top==1e5f||bottom==-1e5f||tip==-1e5f||!std::isfinite(top-bottom)||!std::isfinite(tip-edge))
        throw std::runtime_error("Missing central incisors or tongue");
    return {top-bottom,tip-edge};
}

int main(int argc, char** argv){
    try{
        if(argc<2)throw std::runtime_error("Pass one or more book IDs");
        const char* cast[]={"JUNE","FELIX","OKAFOR","ADA"};
        Mesh oral;
        puts("id,speaker,frame,aperture,peak,jaw,press,blink,tuck,dental,rounding,power,top,low,leftTop,leftLow,rightTop,rightLow,leftX,rightX,topZ,lowZ,sibilant,incisors,tipDepth,openingWidth,openingArea");
        for(int n=1;n<argc;n++){
            Take take(argv[n]);rehearse(take);
            for(int i=0;i<int(take.frames.size());i++)for(int k=0;k<4;k++){
                const auto& p=take.at(i).actor[k];
                if(!p.visible)continue;
                auto& e=p.e;
                Head h(Role(k),e);h.tissue=p.tissue;
                const float x=h.mouthCenter(),width=h.mouthWidth();
                float peak=0,center=0,area=0;
                for(int q=-20;q<=20;q++){
                    auto mouth=h.lips(x+width*q/20);
                    float mm=mouth.top-mouth.low;
                    if(!std::isfinite(mm)||mm<-.001f)throw std::runtime_error("Invalid lip opening");
                    peak=std::max(peak,mm);
                    // Trapezoids in head space, excluding the red border.
                    area+=mm*width*(abs(q)==20?.025f:.05f);
                    if(!q)center=mm;
                }
                // Sample the expression after gesture and dialogue blending.
                // Keep the jaw rounding control before it saturates.
                printf("%s,%s,%d,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f",
                       argv[n],cast[k],i,center,peak,e.jaw,e.close,e.blink,
                       e.tuck,e.th,e.pucker+.69f*e.funnel);
                const auto d=h.lips(x),l=h.lips(x-width*.57f),r=h.lips(x+width*.57f);
                const auto a=h.skin(0,h.mouthY,false,true).p.xyz;
                const auto b=h.skin(0,h.mouthY,false,false).p.xyz;
                for(float value:{p.voice.power,d.top,d.low,l.top,l.low,r.top,r.low,x-width,x+width,a.z,b.z}){
                    if(!std::isfinite(value))throw std::runtime_error("Invalid landmark");
                    printf(",%.5f",value);
                }
                printf(",%.5f,",e.sibilant);
                if(k<2&&std::max(e.sibilant,e.th)>.2f){
                    auto teeth=section(h,oral);
                    printf("%.5f,%.5f",teeth.clearance,teeth.tipDepth);
                }else printf(",");
                printf(",%.5f,%.5f\n",2*width*h.lipOpening(),area);
            }
        }
    }catch(const std::exception& e){fprintf(stderr,"speech: %s\n",e.what());return 1;}
}
