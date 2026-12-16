// An open smile can travel far at the ends of a word but stay almost
// fixed through two separate syllables. Measure the recovery between
// the two stressed vowel openings in the recorded "A I" glide pairs.
#include "direction.hpp"
using namespace jf;

static bool inspect(Take& take, Role who, int& tests){
    const auto& cues=take.syllables[who];
    const float rate=take.fps;
    bool ok=true;
    for(size_t j=1;j<cues.size();j++){
        const auto& a=cues[j-1];
        const auto& b=cues[j];
        if(a.word!=b.word||fabsf(a.to-b.from)>.018f)continue;
        if(a.initial<.63f||a.initial>.91f||a.final<.96f||
           b.initial<.1f||b.initial>.41f||b.final<.96f)continue;
        // Two quick syllables can run together. Only test pairs with
        // enough samples for a distinct rise and fall.
        if((b.to-a.from)*rate<6.6f)continue;
        float pivot=b.from*rate;
        float left=0,right=0,valley=1e6f;
        for(int f=std::max(0,int(ceilf(a.from*rate-.6f)));f<int(take.frames.size())&&f<=b.to*rate+.2f;f++){
            auto& p=take.at(f).actor[who];
            if(!p.visible)continue;
            Head h(who,p.e);
            h.tissue=p.tissue;
            auto lip=h.lips(h.mouthCenter());
            float gap=lip.top-lip.low;
            if(!std::isfinite(gap))throw std::runtime_error("Invalid lip opening");
            if(f<=pivot-1.25f)left=std::max(left,gap);
            if(f>=pivot-1.8f&&f<=pivot+.6f)valley=std::min(valley,gap);
            if(f>=pivot+.75f)right=std::max(right,gap);
        }
        ++tests;
        float recovery=std::min(left,right)-valley;
        printf("%s,%s,%d,%.2f,%.3f,%.3f,%.3f,%.3f\n",take.id.c_str(),
               who==JUNE?"JUNE":"FELIX",a.word,pivot,left,valley,right,recovery);
        if(recovery<.7f||valley<1.f)ok=false;
    }
    return ok;
}
int main(int argc,char**argv){
    try{
        if(argc<2)throw std::runtime_error("Pass book IDs (e.g. 01 10)");
        puts("id,role,word,boundary,first_mm,between_mm,second_mm,recovery_mm");
        int tests=0;
        bool ok=true;
        for(int n=1;n<argc;n++){
            Take take(argv[n]);
            rehearse(take);
            for(auto who:{JUNE,FELIX})ok&=inspect(take,who,tests);
        }
        fprintf(stderr,"%d double glides checked\n",tests);
        return ok&&tests?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-glides: %s\n",e.what());
        return 1;
    }
}
